using System.Security.Claims;
using CvManager.Ai.Model;
using CvManager.Ai.Service;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
using CvManager.Cvs.Dto;
using CvManager.Cvs.Mapper;
using CvManager.Cvs.Model;
using CvManager.Cvs.Service;
using CvManager.Data;
using CvManager.Users.Model;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CvManager.Api.Tests;

public class CvOwnershipTests
{
    [Fact]
    public void AliceCanListViewAndUpdateOwnCv()
    {
        var harness = CreateHarness(2);

        var cvs = harness.CvService.ListCvs();
        var cv = harness.CvService.GetCv(1);
        var updated = harness.CvService.UpdateCv(1, new CvUpdateRequest("Alice Updated CV"));

        Assert.Single(cvs);
        Assert.Equal(1, cvs[0].Id);
        Assert.Equal(2, cv.OwnerUserId);
        Assert.Equal("Alice Updated CV", updated.Title);
    }

    [Fact]
    public void AliceCannotAccessBobsCvByDirectId()
    {
        var harness = CreateHarness(2);

        var exception = Assert.Throws<NotFoundException>(() => harness.CvService.GetCv(2));

        Assert.Equal("CV_NOT_FOUND", exception.Code);
    }

    [Fact]
    public void AliceSearchResultsExcludeBobsCv()
    {
        var harness = CreateHarness(2);

        var cvs = harness.CvService.SearchCvs("Bob");

        Assert.Empty(cvs);
    }

    [Fact]
    public void AliceCannotCreateCvForBob()
    {
        var harness = CreateHarness(2);
        var request = new CvCreateRequest(3, "Forged CV", harness.BobFile);

        var exception = Assert.Throws<NotFoundException>(() => harness.CvService.CreateCv(request));

        Assert.Equal("USER_NOT_FOUND", exception.Code);
    }

    [Fact]
    public void AdminCanManageAllCvs()
    {
        var harness = CreateHarness(1, admin: true);

        var cvs = harness.CvService.ListCvs();
        var bobCv = harness.CvService.GetCv(2);
        var updated = harness.CvService.UpdateCv(2, new CvUpdateRequest("Bob Updated CV"));
        var created = harness.CvService.CreateCv(new CvCreateRequest(3, "Bob Extra CV", harness.BobFile));

        Assert.Equal(2, cvs.Count);
        Assert.Equal(3, bobCv.OwnerUserId);
        Assert.Equal("Bob Updated CV", updated.Title);
        Assert.Equal(3, created.OwnerUserId);
    }

    [Fact]
    public void ReadingCvWhosePathEscapesUploadDirIsRejected()
    {
        var harness = CreateHarness(1, admin: true);
        var outsideFile = Path.Combine(Path.GetTempPath(), Guid.NewGuid() + "-secret.html");
        File.WriteAllText(outsideFile, "<html><body>host secret</body></html>");
        try
        {
            var cv = harness.DbContext.Cvs.First(candidate => candidate.Id == 1);
            cv.UploadedHtmlFilePath = outsideFile;
            harness.DbContext.SaveChanges();

            var exception = Assert.Throws<NotFoundException>(() => harness.CvService.GetUploadedHtml(1));

            Assert.Equal("CV_FILE_NOT_FOUND", exception.Code);
        }
        finally
        {
            File.Delete(outsideFile);
        }
    }

    [Fact]
    public void AiActionsRequireCvAccessAndAllowAdmin()
    {
        var aliceHarness = CreateHarness(2);

        var exception = Assert.Throws<NotFoundException>(() => aliceHarness.AiService.ListSuggestions(2));

        Assert.Equal("CV_NOT_FOUND", exception.Code);

        var adminHarness = CreateHarness(1, admin: true);
        var suggestions = adminHarness.AiService.ListSuggestions(2);
        var created = adminHarness.AiService.ImproveSummary(2);

        Assert.Single(suggestions);
        Assert.Equal(2, suggestions[0].CvId);
        Assert.Equal(2, created.CvId);
    }

    [Fact]
    public void UnauthenticatedRequestIsRejected()
    {
        var harness = CreateHarness(null);

        var exception = Assert.Throws<UnauthorizedRequestException>(() => harness.CvService.ListCvs());

        Assert.Equal("AUTH_REQUIRED", exception.Code);
    }

    private static TestHarness CreateHarness(long? userId, bool admin = false)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var dbContext = new AppDbContext(options);
        var fileDirectory = Path.Combine(AppContext.BaseDirectory, "cv-test-files", Guid.NewGuid().ToString());
        Directory.CreateDirectory(fileDirectory);
        var aliceFile = Path.Combine(fileDirectory, "alice-cv.html");
        var bobFile = Path.Combine(fileDirectory, "bob-cv.html");
        File.WriteAllText(aliceFile, "<html><body>Alice CV</body></html>");
        File.WriteAllText(bobFile, "<html><body>Bob CV</body></html>");

        Seed(dbContext, aliceFile, bobFile);

        // Mirror the authenticated cookie principal produced by AuthController.Login.
        var httpContext = new DefaultHttpContext();
        if (userId.HasValue)
        {
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, userId.Value.ToString()),
                new(ClaimTypes.Email, $"user-{userId.Value}@example.com"),
                new(ClaimTypes.Name, $"User {userId.Value}"),
                new(ClaimTypes.Role, AppRoles.User)
            };
            if (admin)
            {
                claims.Add(new Claim(ClaimTypes.Role, AppRoles.Admin));
            }
            httpContext.User = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestCookie"));
        }

        var currentUserService = new CurrentUserService(
            new HttpContextAccessor { HttpContext = httpContext });

        var cvService = new CvService(
            dbContext,
            new CvMapper(),
            new CvStorageOptions { UploadDir = fileDirectory },
            currentUserService);

        var aiService = new AiApplicationService(cvService, new FixedAiService(), dbContext);
        return new TestHarness(dbContext, cvService, aiService, aliceFile, bobFile);
    }

    private static void Seed(AppDbContext dbContext, string aliceFile, string bobFile)
    {
        var now = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
        var admin = new UserAccount
        {
            Id = 1,
            Email = "admin@example.com",
            DisplayName = "Admin User",
            PasswordHash = "hash",
            CreatedAt = now
        };
        var alice = new UserAccount
        {
            Id = 2,
            Email = "alice@example.com",
            DisplayName = "Alice Student",
            PasswordHash = "hash",
            CreatedAt = now
        };
        var bob = new UserAccount
        {
            Id = 3,
            Email = "bob@example.com",
            DisplayName = "Bob Student",
            PasswordHash = "hash",
            CreatedAt = now
        };

        dbContext.Users.AddRange(admin, alice, bob);
        dbContext.Cvs.AddRange(
            new Cv
            {
                Id = 1,
                Owner = alice,
                OwnerUserId = alice.Id,
                Title = "Alice Demo CV",
                UploadedHtmlFilePath = aliceFile,
                CreatedAt = now,
                UpdatedAt = now
            },
            new Cv
            {
                Id = 2,
                Owner = bob,
                OwnerUserId = bob.Id,
                Title = "Bob Demo CV",
                UploadedHtmlFilePath = bobFile,
                CreatedAt = now,
                UpdatedAt = now
            });
        dbContext.AiSuggestions.Add(new AiSuggestion
        {
            Id = 1,
            CvId = 2,
            ActionType = AiActionType.IMPROVE_SUMMARY,
            OriginalText = "Bob CV",
            SuggestedText = "Improved Bob CV",
            Status = "PENDING",
            CreatedAt = now
        });
        dbContext.SaveChanges();
    }

    private sealed record TestHarness(
        AppDbContext DbContext,
        CvService CvService,
        AiApplicationService AiService,
        string AliceFile,
        string BobFile);

    private sealed class FixedAiService : IAiService
    {
        public string Suggest(AiActionType actionType, string input)
        {
            return "Fixed suggestion";
        }
    }
}

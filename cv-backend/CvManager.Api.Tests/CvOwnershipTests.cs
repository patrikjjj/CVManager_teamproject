using CvManager.Ai.Model;
using CvManager.Ai.Service;
using CvManager.Common.Exceptions;
using CvManager.Cvs.Dto;
using CvManager.Cvs.Mapper;
using CvManager.Cvs.Model;
using CvManager.Cvs.Service;
using CvManager.Data;
using CvManager.Users.Model;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CvManager.Api.Tests;

// Ownership and role checks against the (argument-based) CvService. The web layer
// resolves the caller from the auth cookie and passes (userId, isAdmin); these
// tests exercise the service directly with those two values.
public class CvOwnershipTests
{
    private const long AdminId = 1;
    private const long AliceId = 2;
    private const long BobId = 3;

    [Fact]
    public void AliceCanListViewAndUpdateOwnCv()
    {
        var harness = CreateHarness();

        var cvs = harness.CvService.ListCvs(AliceId, requesterIsAdmin: false, ownerUserId: null, archived: false);
        var cv = harness.CvService.GetCv(1, AliceId, requesterIsAdmin: false);
        var updated = harness.CvService.UpdateCv(1, new CvUpdateRequest("Alice Updated CV"), AliceId, requesterIsAdmin: false);

        Assert.Single(cvs);
        Assert.Equal(1, cvs[0].Id);
        Assert.Equal(AliceId, cv.OwnerUserId);
        Assert.Equal("Alice Updated CV", updated.Title);
    }

    [Fact]
    public void AliceCannotAccessBobsCvByDirectId()
    {
        var harness = CreateHarness();

        var exception = Assert.Throws<NotFoundException>(
            () => harness.CvService.GetCv(2, AliceId, requesterIsAdmin: false));

        Assert.Equal("CV_NOT_FOUND", exception.Code);
    }

    [Fact]
    public void AliceSearchResultsExcludeBobsCv()
    {
        var harness = CreateHarness();

        var cvs = harness.CvService.SearchCvs("Bob", AliceId, requesterIsAdmin: false, ownerUserId: null, archived: false);

        Assert.Empty(cvs);
    }

    [Fact]
    public void NonAdminCreateIsForcedToOwnAccount()
    {
        var harness = CreateHarness();

        // Alice asks to create a CV owned by Bob; the service forces ownership to her.
        var created = harness.CvService.CreateCv(
            new CvCreateRequest("Sneaky CV", BobId, null),
            AliceId,
            requesterIsAdmin: false);

        Assert.Equal(AliceId, created.OwnerUserId);
    }

    [Fact]
    public void AdminCanManageAllCvs()
    {
        var harness = CreateHarness();

        var cvs = harness.CvService.ListCvs(AdminId, requesterIsAdmin: true, ownerUserId: null, archived: false);
        var bobCv = harness.CvService.GetCv(2, AdminId, requesterIsAdmin: true);
        var updated = harness.CvService.UpdateCv(2, new CvUpdateRequest("Bob Updated CV"), AdminId, requesterIsAdmin: true);
        var created = harness.CvService.CreateCv(
            new CvCreateRequest("Bob Extra CV", BobId, null),
            AdminId,
            requesterIsAdmin: true);

        Assert.Equal(2, cvs.Count);
        Assert.Equal(BobId, bobCv.OwnerUserId);
        Assert.Equal("Bob Updated CV", updated.Title);
        Assert.Equal(BobId, created.OwnerUserId);
    }

    [Fact]
    public void ArchiveHidesCvFromActiveListAndRestoreBringsItBack()
    {
        var harness = CreateHarness();

        harness.CvService.ArchiveCv(1, AliceId, requesterIsAdmin: false);

        var active = harness.CvService.ListCvs(AliceId, requesterIsAdmin: false, ownerUserId: null, archived: false);
        var archived = harness.CvService.ListCvs(AliceId, requesterIsAdmin: false, ownerUserId: null, archived: true);
        Assert.Empty(active);
        Assert.Single(archived);
        Assert.True(archived[0].IsArchived);

        harness.CvService.RestoreCv(1, AliceId, requesterIsAdmin: false);
        var restored = harness.CvService.ListCvs(AliceId, requesterIsAdmin: false, ownerUserId: null, archived: false);
        Assert.Single(restored);
    }

    [Fact]
    public void AliceCannotArchiveBobsCv()
    {
        var harness = CreateHarness();

        var exception = Assert.Throws<NotFoundException>(
            () => harness.CvService.ArchiveCv(2, AliceId, requesterIsAdmin: false));

        Assert.Equal("CV_NOT_FOUND", exception.Code);
    }

    [Fact]
    public void AdminDeleteRemovesCvAndItsSuggestions()
    {
        var harness = CreateHarness();

        harness.CvService.DeleteCv(2, AdminId, requesterIsAdmin: true);

        Assert.False(harness.DbContext.Cvs.Any(cv => cv.Id == 2));
        Assert.False(harness.DbContext.AiSuggestions.Any(suggestion => suggestion.CvId == 2));
    }

    [Fact]
    public void UpdateCvContentSavesStructuredData()
    {
        var harness = CreateHarness();
        var content = new CvContent(
            new PersonalDetails("Alice Smith", "alice@example.com", null, null),
            "A motivated developer.",
            null, null, null, null, null);

        var updated = harness.CvService.UpdateCvContent(1, content, AliceId, requesterIsAdmin: false);

        Assert.Equal("Alice Smith", updated.Content?.PersonalDetails?.FullName);
        Assert.Equal("A motivated developer.", updated.Content?.Summary);
    }

    [Fact]
    public void AiActionsRequireCvAccessAndAllowAdmin()
    {
        var harness = CreateHarness();

        var exception = Assert.Throws<NotFoundException>(
            () => harness.AiService.ListSuggestions(2, AliceId, requesterIsAdmin: false));
        Assert.Equal("CV_NOT_FOUND", exception.Code);

        var suggestions = harness.AiService.ListSuggestions(2, AdminId, requesterIsAdmin: true);
        var created = harness.AiService.ImproveSummary(2, AdminId, requesterIsAdmin: true);

        Assert.Single(suggestions);
        Assert.Equal(2, suggestions[0].CvId);
        Assert.Equal(2, created.CvId);
    }

    private static TestHarness CreateHarness()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var dbContext = new AppDbContext(options);

        Seed(dbContext);

        var cvService = new CvService(dbContext, new CvMapper());
        var aiService = new AiApplicationService(cvService, new FixedAiService(), dbContext);
        return new TestHarness(dbContext, cvService, aiService);
    }

    private static void Seed(AppDbContext dbContext)
    {
        var now = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
        var admin = new UserAccount { Id = AdminId, Email = "admin@example.com", DisplayName = "Admin User", PasswordHash = "hash", CreatedAt = now };
        var alice = new UserAccount { Id = AliceId, Email = "alice@example.com", DisplayName = "Alice Student", PasswordHash = "hash", CreatedAt = now };
        var bob = new UserAccount { Id = BobId, Email = "bob@example.com", DisplayName = "Bob Student", PasswordHash = "hash", CreatedAt = now };

        dbContext.Users.AddRange(admin, alice, bob);
        dbContext.Cvs.AddRange(
            new Cv { Id = 1, Owner = alice, OwnerUserId = alice.Id, Title = "Alice Demo CV", CreatedAt = now, UpdatedAt = now },
            new Cv { Id = 2, Owner = bob, OwnerUserId = bob.Id, Title = "Bob Demo CV", CreatedAt = now, UpdatedAt = now });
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
        AiApplicationService AiService);

    private sealed class FixedAiService : IAiService
    {
        public string Suggest(AiActionType actionType, string input) => "Fixed suggestion";
    }
}

using CvManager.Admin.Service;
using CvManager.Ai.Model;
using CvManager.Common.Pagination;
using CvManager.Data;
using CvManager.Users.Model;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CvManager.Api.Tests.Admin;

public class TokenUsageServiceTests
{
    private static readonly PageRequest DefaultPage = new(1, 20);

    [Fact]
    public void GetUsage_AggregatesTotalsAndListsUsers()
    {
        var dbContext = CreateContext();
        SeedUser(dbContext, 1, "alice@example.com");
        SeedUser(dbContext, 2, "bob@example.com");
        AddUsage(dbContext, userId: 1, AiActionType.IMPROVE_SUMMARY, "gpt-4o-mini", 10, 5);
        AddUsage(dbContext, userId: 1, AiActionType.EVALUATE_FIT, "gpt-4o-mini", 20, 10);
        AddUsage(dbContext, userId: 2, AiActionType.IMPROVE_SKILLS, "gpt-4o-mini", 3, 2);

        var service = new TokenUsageService(dbContext);

        var report = service.GetUsage(new TokenUsageQuery(), DefaultPage);

        Assert.Equal(3, report.Summary.TotalRecords);
        Assert.Equal(33, report.Summary.PromptTokens);
        Assert.Equal(17, report.Summary.CompletionTokens);
        Assert.Equal(50, report.Summary.TotalTokens);

        // One row per user, ordered by total tokens (Alice 45 before Bob 5).
        Assert.Equal(2, report.Users.TotalItems);
        Assert.Equal(2, report.Users.Items.Count);
        Assert.Equal("alice@example.com", report.Users.Items[0].UserEmail);
        Assert.Equal(45, report.Users.Items[0].TotalTokens);
        Assert.Equal(30, report.Users.Items[0].PromptTokens);
        Assert.Equal(15, report.Users.Items[0].CompletionTokens);
        Assert.Equal("bob@example.com", report.Users.Items[1].UserEmail);
    }

    [Fact]
    public void GetUsage_FiltersByUser()
    {
        var dbContext = CreateContext();
        SeedUser(dbContext, 1, "alice@example.com");
        SeedUser(dbContext, 2, "bob@example.com");
        AddUsage(dbContext, userId: 1, AiActionType.IMPROVE_SUMMARY, "gpt-4o-mini", 10, 5);
        AddUsage(dbContext, userId: 2, AiActionType.IMPROVE_SKILLS, "gpt-4o-mini", 3, 2);

        var service = new TokenUsageService(dbContext);

        var report = service.GetUsage(new TokenUsageQuery(UserId: 2), DefaultPage);

        Assert.Equal(1, report.Summary.TotalRecords);
        Assert.Equal(5, report.Summary.TotalTokens);
        var user = Assert.Single(report.Users.Items);
        Assert.Equal(2, user.UserId);
    }

    [Fact]
    public void GetUsage_FiltersByUserSearchOnEmailCaseInsensitively()
    {
        var dbContext = CreateContext();
        SeedUser(dbContext, 1, "alice@example.com");
        SeedUser(dbContext, 2, "bob@example.com");
        AddUsage(dbContext, userId: 1, AiActionType.IMPROVE_SUMMARY, "gpt-4o-mini", 10, 5);
        AddUsage(dbContext, userId: 2, AiActionType.IMPROVE_SKILLS, "gpt-4o-mini", 3, 2);

        var service = new TokenUsageService(dbContext);

        var report = service.GetUsage(new TokenUsageQuery(UserSearch: "ALICE"), DefaultPage);

        var user = Assert.Single(report.Users.Items);
        Assert.Equal("alice@example.com", user.UserEmail);
        Assert.Equal(1, report.Summary.TotalRecords);
    }

    [Fact]
    public void GetUsage_FiltersByActionType()
    {
        var dbContext = CreateContext();
        SeedUser(dbContext, 1, "alice@example.com");
        AddUsage(dbContext, userId: 1, AiActionType.IMPROVE_SUMMARY, "gpt-4o-mini", 10, 5);
        AddUsage(dbContext, userId: 1, AiActionType.EVALUATE_FIT, "gpt-4o-mini", 20, 10);

        var service = new TokenUsageService(dbContext);

        var report = service.GetUsage(new TokenUsageQuery(ActionType: AiActionType.EVALUATE_FIT), DefaultPage);

        Assert.Equal(1, report.Summary.TotalRecords);
        Assert.Equal(30, report.Summary.TotalTokens);
    }

    [Fact]
    public void GetUsage_WithNoData_ReturnsZeroedSummary()
    {
        var dbContext = CreateContext();
        var service = new TokenUsageService(dbContext);

        var report = service.GetUsage(new TokenUsageQuery(), DefaultPage);

        Assert.Equal(0, report.Summary.TotalRecords);
        Assert.Equal(0, report.Summary.TotalTokens);
        Assert.Empty(report.Users.Items);
        Assert.Equal(0, report.Users.TotalPages);
        Assert.Empty(report.TopModels);
    }

    [Fact]
    public void GetUsage_PaginatesUsersButAggregatesOverFullSet()
    {
        var dbContext = CreateContext();
        for (var i = 1; i <= 5; i++)
        {
            SeedUser(dbContext, i, $"user{i}@example.com");
            // Descending tokens so ordering by total tokens is deterministic.
            AddUsage(dbContext, userId: i, AiActionType.IMPROVE_SUMMARY, "gpt-4o-mini", (6 - i) * 10, 0);
        }

        var service = new TokenUsageService(dbContext);

        var firstPage = service.GetUsage(new TokenUsageQuery(), new PageRequest(1, 2));

        // Summary spans the whole set even though only a page of users is returned.
        Assert.Equal(5, firstPage.Summary.TotalRecords);
        Assert.Equal(150, firstPage.Summary.TotalTokens);
        Assert.Equal(2, firstPage.Users.Items.Count);
        Assert.Equal(5, firstPage.Users.TotalItems);
        Assert.Equal(3, firstPage.Users.TotalPages);
        Assert.Equal("user1@example.com", firstPage.Users.Items[0].UserEmail);

        var lastPage = service.GetUsage(new TokenUsageQuery(), new PageRequest(3, 2));
        Assert.Single(lastPage.Users.Items);
    }

    [Fact]
    public void GetUsage_ComputesStatusCountsAndUserLimitFlags()
    {
        var dbContext = CreateContext();
        SeedUser(dbContext, 1, "alice@example.com");
        SeedUser(dbContext, 2, "bob@example.com");
        SeedUser(dbContext, 3, "carol@example.com");
        AddUsage(dbContext, userId: 1, AiActionType.IMPROVE_SUMMARY, "gpt-4o-mini", 10, 5, AiUsageStatus.Success);
        AddUsage(dbContext, userId: 1, AiActionType.IMPROVE_SKILLS, "gpt-4o-mini", 10, 5, AiUsageStatus.OverLimit);
        AddUsage(dbContext, userId: 2, AiActionType.EVALUATE_FIT, "gpt-4o", 0, 0, AiUsageStatus.Blocked);
        AddUsage(dbContext, userId: 3, AiActionType.IMPROVE_EDUCATION, "gpt-4o", 4, 1, AiUsageStatus.Success);

        var service = new TokenUsageService(dbContext);

        var report = service.GetUsage(new TokenUsageQuery(), DefaultPage);

        Assert.Equal(2, report.StatusCounts.Success);
        Assert.Equal(1, report.StatusCounts.OverLimit);
        Assert.Equal(1, report.StatusCounts.Blocked);

        // Alice hit a soft limit; Bob was blocked (hard) despite zero tokens; Carol is clean.
        var alice = Assert.Single(report.Users.Items, user => user.UserId == 1);
        Assert.Equal("soft", alice.LimitFlag);
        var bob = Assert.Single(report.Users.Items, user => user.UserId == 2);
        Assert.Equal("hard", bob.LimitFlag);
        var carol = Assert.Single(report.Users.Items, user => user.UserId == 3);
        Assert.Null(carol.LimitFlag);

        Assert.Contains(report.TopModels, model => model.Model == "gpt-4o-mini" && model.TotalTokens == 30);
    }

    private static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AppDbContext(options);
    }

    private static void SeedUser(AppDbContext dbContext, long id, string email)
    {
        dbContext.Users.Add(new UserAccount
        {
            Id = id,
            Email = email,
            DisplayName = email,
            PasswordHash = "hash",
            CreatedAt = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified),
        });
        dbContext.SaveChanges();
    }

    private static void AddUsage(
        AppDbContext dbContext,
        long userId,
        AiActionType actionType,
        string model,
        int prompt,
        int completion,
        string status = AiUsageStatus.Success)
    {
        dbContext.AiTokenUsages.Add(new AiTokenUsage
        {
            UserId = userId,
            ActionType = actionType,
            Model = model,
            PromptTokens = prompt,
            CompletionTokens = completion,
            TotalTokens = prompt + completion,
            Status = status,
        });
        dbContext.SaveChanges();
    }
}

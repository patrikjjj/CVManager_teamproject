using CvManager.Admin.Service;
using CvManager.Ai.Model;
using CvManager.Data;
using CvManager.Users.Model;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CvManager.Api.Tests.Admin;

public class TokenUsageServiceTests
{
    [Fact]
    public void GetUsage_AggregatesTotalsAndReturnsRecords()
    {
        var dbContext = CreateContext();
        SeedUser(dbContext, 1, "alice@example.com");
        SeedUser(dbContext, 2, "bob@example.com");
        AddUsage(dbContext, userId: 1, AiActionType.IMPROVE_SUMMARY, "gpt-4o-mini", 10, 5);
        AddUsage(dbContext, userId: 1, AiActionType.EVALUATE_FIT, "gpt-4o-mini", 20, 10);
        AddUsage(dbContext, userId: 2, AiActionType.IMPROVE_SKILLS, "gpt-4o-mini", 3, 2);

        var service = new TokenUsageService(dbContext);

        var report = service.GetUsage(new TokenUsageQuery());

        Assert.Equal(3, report.Summary.TotalRecords);
        Assert.Equal(33, report.Summary.PromptTokens);
        Assert.Equal(17, report.Summary.CompletionTokens);
        Assert.Equal(50, report.Summary.TotalTokens);
        Assert.Equal(3, report.Records.Count);
        Assert.Contains(report.Records, record => record.UserEmail == "alice@example.com");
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

        var report = service.GetUsage(new TokenUsageQuery(UserId: 2));

        Assert.Equal(1, report.Summary.TotalRecords);
        Assert.Equal(5, report.Summary.TotalTokens);
        Assert.All(report.Records, record => Assert.Equal(2, record.UserId));
    }

    [Fact]
    public void GetUsage_FiltersByActionType()
    {
        var dbContext = CreateContext();
        SeedUser(dbContext, 1, "alice@example.com");
        AddUsage(dbContext, userId: 1, AiActionType.IMPROVE_SUMMARY, "gpt-4o-mini", 10, 5);
        AddUsage(dbContext, userId: 1, AiActionType.EVALUATE_FIT, "gpt-4o-mini", 20, 10);

        var service = new TokenUsageService(dbContext);

        var report = service.GetUsage(new TokenUsageQuery(ActionType: AiActionType.EVALUATE_FIT));

        Assert.Equal(1, report.Summary.TotalRecords);
        Assert.Equal(30, report.Summary.TotalTokens);
    }

    [Fact]
    public void GetUsage_WithNoData_ReturnsZeroedSummary()
    {
        var dbContext = CreateContext();
        var service = new TokenUsageService(dbContext);

        var report = service.GetUsage(new TokenUsageQuery());

        Assert.Equal(0, report.Summary.TotalRecords);
        Assert.Equal(0, report.Summary.TotalTokens);
        Assert.Empty(report.Records);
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
        AppDbContext dbContext, long userId, AiActionType actionType, string model, int prompt, int completion)
    {
        dbContext.AiTokenUsages.Add(new AiTokenUsage
        {
            UserId = userId,
            ActionType = actionType,
            Model = model,
            PromptTokens = prompt,
            CompletionTokens = completion,
            TotalTokens = prompt + completion,
            Status = AiUsageStatus.Success,
        });
        dbContext.SaveChanges();
    }
}

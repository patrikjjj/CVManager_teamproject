using CvManager.Admin.Model;
using CvManager.Admin.Service;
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

namespace CvManager.Api.Tests.Ai;

public class AiActionServiceTests
{
    private const long OwnerId = 1;
    private const long CvId = 1;
    private const long OtherCvId = 2;

    [Fact]
    public async Task ImproveSection_PassesSummaryTextAndPersistsPendingSuggestion()
    {
        var harness = CreateHarness();

        var suggestion = await harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false);

        Assert.Equal(AiActionType.IMPROVE_SUMMARY, suggestion.ActionType);
        Assert.Equal("PENDING", suggestion.Status);
        Assert.Equal("AI says hi", suggestion.SuggestedText);
        Assert.Contains("Seasoned engineer", harness.AiProvider.LastInput);
        Assert.True(harness.DbContext.AiSuggestions.Any(s => s.Id == suggestion.Id));
    }

    [Fact]
    public async Task ImproveSection_WorkExperience_RendersStructuredEntriesAsText()
    {
        var harness = CreateHarness();

        var suggestion = await harness.AiService.ImproveSection("work_experience", CvId, OwnerId, requesterIsAdmin: false);

        Assert.Equal(AiActionType.IMPROVE_WORK_EXPERIENCE, suggestion.ActionType);
        Assert.Contains("Developer", harness.AiProvider.LastInput);
        Assert.Contains("Net Group", harness.AiProvider.LastInput);
    }

    [Fact]
    public async Task ImproveSection_WithUnknownSection_Throws()
    {
        var harness = CreateHarness();

        var exception = await Assert.ThrowsAsync<BadRequestException>(
            () => harness.AiService.ImproveSection("hobbies", CvId, OwnerId, requesterIsAdmin: false));

        Assert.Equal("AI_UNKNOWN_SECTION", exception.Code);
    }

    [Fact]
    public async Task EvaluateFit_PassesJobPositionAndFullCvContext()
    {
        var harness = CreateHarness();

        var suggestion = await harness.AiService.EvaluateFit("Senior Data Engineer", CvId, OwnerId, requesterIsAdmin: false);

        Assert.Equal(AiActionType.EVALUATE_FIT, suggestion.ActionType);
        Assert.Equal("PENDING", suggestion.Status);
        Assert.Equal("Senior Data Engineer", harness.AiProvider.LastJobPosition);
        Assert.Contains("Seasoned engineer", harness.AiProvider.LastInput);
        Assert.Contains("C#", harness.AiProvider.LastInput);
    }

    [Fact]
    public async Task ImproveSection_RecordsTokenUsageForTheRequester()
    {
        var harness = CreateHarness();

        await harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false);

        var usage = harness.DbContext.AiTokenUsages.Single();
        Assert.Equal(OwnerId, usage.UserId);
        Assert.Equal(AiActionType.IMPROVE_SUMMARY, usage.ActionType);
        Assert.Equal(CvId, usage.CvId);
        Assert.Equal("test-model", usage.Model);
        Assert.Equal(10, usage.PromptTokens);
        Assert.Equal(5, usage.CompletionTokens);
        Assert.Equal(15, usage.TotalTokens);
        Assert.Equal(AiUsageStatus.Success, usage.Status);
    }

    [Fact]
    public async Task ImproveSection_WithTrackingDisabled_RecordsNoUsage()
    {
        var harness = CreateHarness();
        SetSetting(harness.DbContext, AppSettingKeys.AiTokenTrackingEnabled, "false");

        await harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false);

        Assert.False(harness.DbContext.AiTokenUsages.Any());
    }

    [Fact]
    public async Task ImproveSection_OverPerUserLimitInSoftMode_ServesAndFlags()
    {
        var harness = CreateHarness();
        SetSetting(harness.DbContext, AppSettingKeys.AiTokenLimitMode, AiTokenLimitModes.Soft);
        SetSetting(harness.DbContext, AppSettingKeys.AiTokenLimitPerUser, "15");
        SeedUsage(harness.DbContext, OwnerId, totalTokens: 15, AiUsageStatus.Success);

        var suggestion = await harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false);

        Assert.Equal("PENDING", suggestion.Status);
        var latest = harness.DbContext.AiTokenUsages.OrderByDescending(u => u.Id).First();
        Assert.Equal(AiUsageStatus.OverLimit, latest.Status);
    }

    [Fact]
    public async Task ImproveSection_OverPerUserLimitInHardMode_BlocksAndRecordsBlocked()
    {
        var harness = CreateHarness();
        SetSetting(harness.DbContext, AppSettingKeys.AiTokenLimitMode, AiTokenLimitModes.Hard);
        SetSetting(harness.DbContext, AppSettingKeys.AiTokenLimitPerUser, "15");
        SeedUsage(harness.DbContext, OwnerId, totalTokens: 15, AiUsageStatus.Success);

        var exception = await Assert.ThrowsAsync<TooManyRequestsException>(
            () => harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false));

        Assert.Equal("AI_TOKEN_LIMIT_REACHED", exception.Code);
        // The blocked attempt is recorded (with no tokens) and no suggestion was created.
        var blocked = harness.DbContext.AiTokenUsages.OrderByDescending(u => u.Id).First();
        Assert.Equal(AiUsageStatus.Blocked, blocked.Status);
        Assert.Equal(0, blocked.TotalTokens);
        Assert.False(harness.DbContext.AiSuggestions.Any());
    }

    [Fact]
    public async Task ImproveSection_UnderLimit_ServesAsSuccess()
    {
        var harness = CreateHarness();
        SetSetting(harness.DbContext, AppSettingKeys.AiTokenLimitMode, AiTokenLimitModes.Hard);
        SetSetting(harness.DbContext, AppSettingKeys.AiTokenLimitPerUser, "1000");
        SeedUsage(harness.DbContext, OwnerId, totalTokens: 15, AiUsageStatus.Success);

        var suggestion = await harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false);

        Assert.Equal("PENDING", suggestion.Status);
        var latest = harness.DbContext.AiTokenUsages.OrderByDescending(u => u.Id).First();
        Assert.Equal(AiUsageStatus.Success, latest.Status);
    }

    [Fact]
    public async Task EvaluateFit_WithoutJobPosition_Throws()
    {
        var harness = CreateHarness();

        var exception = await Assert.ThrowsAsync<BadRequestException>(
            () => harness.AiService.EvaluateFit("  ", CvId, OwnerId, requesterIsAdmin: false));

        Assert.Equal("AI_JOB_POSITION_REQUIRED", exception.Code);
    }

    [Fact]
    public async Task UpdateSuggestionStatus_AcceptsAndPersists()
    {
        var harness = CreateHarness();
        var created = await harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false);

        var accepted = harness.AiService.UpdateSuggestionStatus(CvId, created.Id, "accepted", OwnerId, requesterIsAdmin: false);

        Assert.Equal("ACCEPTED", accepted.Status);
        Assert.Equal("ACCEPTED", harness.DbContext.AiSuggestions.Single(s => s.Id == created.Id).Status);
    }

    [Fact]
    public async Task UpdateSuggestionStatus_WithUnknownStatus_Throws()
    {
        var harness = CreateHarness();
        var created = await harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false);

        var exception = Assert.Throws<BadRequestException>(
            () => harness.AiService.UpdateSuggestionStatus(CvId, created.Id, "MAYBE", OwnerId, requesterIsAdmin: false));

        Assert.Equal("AI_UNKNOWN_STATUS", exception.Code);
    }

    [Fact]
    public async Task UpdateSuggestionStatus_ForSuggestionNotOnThatCv_Throws()
    {
        var harness = CreateHarness();
        var created = await harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false);

        // Suggestion exists but belongs to CvId, not OtherCvId.
        var exception = Assert.Throws<NotFoundException>(
            () => harness.AiService.UpdateSuggestionStatus(OtherCvId, created.Id, "ACCEPTED", OwnerId, requesterIsAdmin: false));

        Assert.Equal("AI_SUGGESTION_NOT_FOUND", exception.Code);
    }

    [Fact]
    public async Task AcceptingImproveSummary_OverwritesCvSummary()
    {
        var harness = CreateHarness();
        var created = await harness.AiService.ImproveSection("summary", CvId, OwnerId, requesterIsAdmin: false);

        harness.AiService.UpdateSuggestionStatus(CvId, created.Id, "ACCEPTED", OwnerId, requesterIsAdmin: false);

        var cv = harness.DbContext.Cvs.Single(c => c.Id == CvId);
        var content = new CvMapper().DeserializeContent(cv.Content);
        Assert.Equal("AI says hi", content.Summary);
    }

    [Fact]
    public async Task AcceptingEvaluateFit_DoesNotChangeCvContent()
    {
        var harness = CreateHarness();
        var created = await harness.AiService.EvaluateFit("Backend Developer", CvId, OwnerId, requesterIsAdmin: false);

        harness.AiService.UpdateSuggestionStatus(CvId, created.Id, "ACCEPTED", OwnerId, requesterIsAdmin: false);

        var cv = harness.DbContext.Cvs.Single(c => c.Id == CvId);
        var content = new CvMapper().DeserializeContent(cv.Content);
        Assert.Equal("Seasoned engineer with a focus on backend systems.", content.Summary);
    }

    [Theory]
    [InlineData(AiActionType.IMPROVE_SUMMARY)]
    [InlineData(AiActionType.IMPROVE_EDUCATION)]
    [InlineData(AiActionType.IMPROVE_WORK_EXPERIENCE)]
    [InlineData(AiActionType.IMPROVE_SKILLS)]
    [InlineData(AiActionType.EVALUATE_FIT)]
    public void AiPrompts_ProduceNonEmptyPromptsForEveryAction(AiActionType actionType)
    {
        var system = AiPrompts.SystemPrompt(actionType);
        var user = AiPrompts.UserPrompt(actionType, "section text", "Backend Developer");

        Assert.False(string.IsNullOrWhiteSpace(system));
        Assert.False(string.IsNullOrWhiteSpace(user));
        Assert.Contains("section text", user);
    }

    [Fact]
    public void AiPrompts_EvaluateFit_IncludesJobPosition()
    {
        var user = AiPrompts.UserPrompt(AiActionType.EVALUATE_FIT, "section text", "Cloud Architect");

        Assert.Contains("Cloud Architect", user);
    }

    private static Harness CreateHarness()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var dbContext = new AppDbContext(options);
        var mapper = new CvMapper();

        var now = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
        var owner = new UserAccount
        {
            Id = OwnerId,
            Email = "owner@example.com",
            DisplayName = "Owner",
            PasswordHash = "hash",
            CreatedAt = now,
        };
        dbContext.Users.Add(owner);

        var content = new CvContent(
            new PersonalDetails("Owner Name", "owner@example.com", "555-0100", "Tallinn"),
            "Seasoned engineer with a focus on backend systems.",
            new List<EducationEntry> { new("University", "Bachelor", "Computer Science", "2016", "2019") },
            new List<WorkEntry> { new("Net Group", "Developer", "2019", "2024", "Built services") },
            new List<SkillEntry> { new("C#", "Advanced") },
            null,
            null);

        dbContext.Cvs.AddRange(
            new Cv
            {
                Id = CvId,
                Owner = owner,
                OwnerUserId = owner.Id,
                Title = "Owner CV",
                Content = mapper.SerializeContent(content),
                CreatedAt = now,
                UpdatedAt = now,
            },
            new Cv
            {
                Id = OtherCvId,
                Owner = owner,
                OwnerUserId = owner.Id,
                Title = "Owner Second CV",
                CreatedAt = now,
                UpdatedAt = now,
            });
        dbContext.SaveChanges();

        var appSettingsService = new AppSettingsService(dbContext);
        var cvService = new CvService(dbContext, mapper, appSettingsService);
        var aiProvider = new RecordingAiService();
        var aiService = new AiApplicationService(cvService, aiProvider, dbContext, appSettingsService);

        return new Harness(dbContext, aiService, aiProvider);
    }

    private static void SetSetting(AppDbContext dbContext, string key, string value)
    {
        var existing = dbContext.AppSettings.FirstOrDefault(setting => setting.Key == key);
        if (existing == null)
        {
            dbContext.AppSettings.Add(new AppSetting { Key = key, Value = value });
        }
        else
        {
            existing.Value = value;
        }

        dbContext.SaveChanges();
    }

    private static void SeedUsage(AppDbContext dbContext, long userId, int totalTokens, string status)
    {
        dbContext.AiTokenUsages.Add(new AiTokenUsage
        {
            UserId = userId,
            ActionType = AiActionType.IMPROVE_SUMMARY,
            Model = "test-model",
            TotalTokens = totalTokens,
            CvId = CvId,
            Status = status,
        });
        dbContext.SaveChanges();
    }

    private sealed record Harness(AppDbContext DbContext, AiApplicationService AiService, RecordingAiService AiProvider);

    private sealed class RecordingAiService : IAiService
    {
        public string? LastJobPosition { get; private set; }

        public string LastInput { get; private set; } = string.Empty;

        public Task<AiCompletion> SuggestAsync(AiActionType actionType, string input, string? jobPosition = null)
        {
            LastInput = input;
            LastJobPosition = jobPosition;
            return Task.FromResult(new AiCompletion("AI says hi", new AiTokenCount(10, 5, 15), "test-model"));
        }
    }
}

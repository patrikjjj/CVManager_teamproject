using System.Text;
using System.Text.Json;
using CvManager.Admin.Model;
using CvManager.Ai.Dto;
using CvManager.Ai.Model;
using CvManager.Admin.Service;
using CvManager.Common.Exceptions;
using CvManager.Cvs.Dto;
using CvManager.Cvs.Service;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Ai.Service;

public class AiApplicationService
{
    public const string StatusPending = "PENDING";
    public const string StatusAccepted = "ACCEPTED";
    public const string StatusDismissed = "DISMISSED";

    // Recorded as the model on a blocked attempt, where no provider call is made.
    private const string UnknownModel = "unknown";

    private static readonly HashSet<string> AllowedStatuses = new(StringComparer.Ordinal)
    {
        StatusPending,
        StatusAccepted,
        StatusDismissed,
    };

    private static readonly Dictionary<string, AiActionType> SectionActions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["summary"] = AiActionType.IMPROVE_SUMMARY,
        ["education"] = AiActionType.IMPROVE_EDUCATION,
        ["work_experience"] = AiActionType.IMPROVE_WORK_EXPERIENCE,
        ["skills"] = AiActionType.IMPROVE_SKILLS,
    };

    private readonly CvService _cvService;
    private readonly IAiService _aiService;
    private readonly AppDbContext _dbContext;
    private readonly AppSettingsService _appSettingsService;

    public AiApplicationService(
        CvService cvService,
        IAiService aiService,
        AppDbContext dbContext,
        AppSettingsService appSettingsService)
    {
        _cvService = cvService;
        _aiService = aiService;
        _dbContext = dbContext;
        _appSettingsService = appSettingsService;
    }

    public Task<AiSuggestionResponse> ImproveSection(
        string? section, long cvId, long requesterUserId, bool requesterIsAdmin)
    {
        if (string.IsNullOrWhiteSpace(section) || !SectionActions.TryGetValue(section.Trim(), out var actionType))
        {
            throw new BadRequestException("Unknown CV section", "AI_UNKNOWN_SECTION");
        }

        return RunAction(actionType, cvId, requesterUserId, requesterIsAdmin);
    }

    public Task<AiSuggestionResponse> EvaluateFit(
        string? jobPosition, long cvId, long requesterUserId, bool requesterIsAdmin)
    {
        if (string.IsNullOrWhiteSpace(jobPosition))
        {
            throw new BadRequestException("Job position is required", "AI_JOB_POSITION_REQUIRED");
        }

        return RunAction(AiActionType.EVALUATE_FIT, cvId, requesterUserId, requesterIsAdmin, jobPosition.Trim());
    }

    public async Task<AiSuggestionResponse> RunAction(
        AiActionType actionType,
        long cvId,
        long requesterUserId,
        bool requesterIsAdmin,
        string? jobPosition = null)
    {
        if (!_appSettingsService.IsAiEnabled())
        {
            throw new BadRequestException("AI actions are disabled", "AI_DISABLED");
        }

        // GetCv enforces CV ownership / admin access and returns the structured content.
        var cvResponse = _cvService.GetCv(cvId, requesterUserId, requesterIsAdmin);
        var cv = _cvService.FindCv(cvResponse.Id);
        var source = ExtractSource(actionType, cvResponse);

        // Token limits are only consulted (and usage only recorded) when tracking is enabled.
        // In hard mode EvaluateTokenLimits records a blocked attempt and throws before the call;
        // in soft mode it returns true so the served call is flagged as over the limit.
        var trackUsage = _appSettingsService.IsAiTokenTrackingEnabled();
        var overLimit = trackUsage && EvaluateTokenLimits(actionType, requesterUserId, cv.Id);

        var completion = await _aiService.SuggestAsync(actionType, source, jobPosition);

        var suggestion = new AiSuggestion
        {
            Cv = cv,
            CvId = cv.Id,
            ActionType = actionType,
            OriginalText = source,
            SuggestedText = completion.Text,
            Status = StatusPending,
        };

        _dbContext.AiSuggestions.Add(suggestion);
        _dbContext.SaveChanges();

        if (trackUsage)
        {
            RecordUsage(
                requesterUserId,
                actionType,
                cv.Id,
                completion,
                overLimit ? AiUsageStatus.OverLimit : AiUsageStatus.Success);
        }

        return ToResponse(suggestion);
    }

    // Checks the per-user and global token limits for the current period. Returns true when a
    // limit is already reached but the mode is "soft" (serve the call and flag it). In "hard"
    // mode it records a blocked attempt and throws 429. Returns false when no limit is reached
    // (or none is configured).
    private bool EvaluateTokenLimits(AiActionType actionType, long userId, long cvId)
    {
        var perUserLimit = _appSettingsService.GetAiTokenLimitPerUser();
        var globalLimit = _appSettingsService.GetAiTokenLimitGlobal();
        if (perUserLimit <= 0 && globalLimit <= 0)
        {
            return false;
        }

        var windowStart = CurrentPeriodStart(_appSettingsService.GetAiTokenLimitPeriod());

        // Blocked attempts spent no tokens, so they are excluded from the running totals.
        var counted = _dbContext.AiTokenUsages.AsNoTracking()
            .Where(usage => usage.CreatedAt >= windowStart && usage.Status != AiUsageStatus.Blocked);

        string? reachedLimit = null;
        if (perUserLimit > 0)
        {
            // Nullable selector + coalesce: SUM over no rows is NULL on PostgreSQL.
            var userTokens = counted.Where(usage => usage.UserId == userId).Sum(usage => (long?)usage.TotalTokens) ?? 0;
            if (userTokens >= perUserLimit)
            {
                reachedLimit = "per-user";
            }
        }

        if (reachedLimit == null && globalLimit > 0)
        {
            var globalTokens = counted.Sum(usage => (long?)usage.TotalTokens) ?? 0;
            if (globalTokens >= globalLimit)
            {
                reachedLimit = "global";
            }
        }

        if (reachedLimit == null)
        {
            return false;
        }

        if (string.Equals(_appSettingsService.GetAiTokenLimitMode(), AiTokenLimitModes.Hard, StringComparison.Ordinal))
        {
            RecordUsage(
                userId,
                actionType,
                cvId,
                new AiCompletion(string.Empty, new AiTokenCount(0, 0, 0), UnknownModel),
                AiUsageStatus.Blocked);
            throw new TooManyRequestsException(
                $"The {reachedLimit} AI token limit has been reached", "AI_TOKEN_LIMIT_REACHED");
        }

        return true;
    }

    private void RecordUsage(long userId, AiActionType actionType, long cvId, AiCompletion completion, string status)
    {
        _dbContext.AiTokenUsages.Add(new AiTokenUsage
        {
            UserId = userId,
            ActionType = actionType,
            Model = completion.Model,
            PromptTokens = completion.Usage.PromptTokens,
            CompletionTokens = completion.Usage.CompletionTokens,
            TotalTokens = completion.Usage.TotalTokens,
            CvId = cvId,
            Status = status,
        });
        _dbContext.SaveChanges();
    }

    // Start of the current usage window: midnight today for "daily", the first of the month
    // otherwise. Uses Unspecified kind to match how created_at timestamps are stored.
    private static DateTime CurrentPeriodStart(string period)
    {
        var now = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
        return string.Equals(period, AiTokenLimitPeriods.Daily, StringComparison.Ordinal)
            ? now.Date
            : new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Unspecified);
    }

    public AiSuggestionResponse UpdateSuggestionStatus(
        long cvId, long suggestionId, string? status, long requesterUserId, bool requesterIsAdmin)
    {
        var normalized = status?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!AllowedStatuses.Contains(normalized))
        {
            throw new BadRequestException("Unknown suggestion status", "AI_UNKNOWN_STATUS");
        }

        // Enforces CV ownership / admin access.
        _cvService.GetCv(cvId, requesterUserId, requesterIsAdmin);

        var suggestion = _dbContext.AiSuggestions
            .FirstOrDefault(candidate => candidate.Id == suggestionId && candidate.CvId == cvId)
            ?? throw new NotFoundException("Suggestion not found", "AI_SUGGESTION_NOT_FOUND");

        // Accepting an improve-section suggestion applies its text to the CV (the explicit
        // user confirmation that lets us overwrite content). Evaluate-fit is an assessment,
        // so there is nothing to write back.
        if (normalized == StatusAccepted)
        {
            ApplyAcceptedSuggestion(suggestion, requesterUserId, requesterIsAdmin);
        }

        suggestion.Status = normalized;
        _dbContext.SaveChanges();
        return ToResponse(suggestion);
    }

    private void ApplyAcceptedSuggestion(AiSuggestion suggestion, long requesterUserId, bool requesterIsAdmin)
    {
        var text = suggestion.SuggestedText;
        switch (suggestion.ActionType)
        {
            case AiActionType.IMPROVE_SUMMARY:
                _cvService.UpdateSummarySection(
                    suggestion.CvId, new SummarySectionRequest(ParseSummary(text)), requesterUserId, requesterIsAdmin);
                break;
            case AiActionType.IMPROVE_EDUCATION:
                // The AI returns a JSON object of structured entries; map each one to the real fields.
                var education = ParseEntries<EduDto>(text)
                    .Select(e => new EducationEntry(e.Institution, e.Degree, e.Field, e.StartYear, e.EndYear))
                    .ToList();
                _cvService.UpdateEducationSection(
                    suggestion.CvId,
                    new EducationSectionRequest(education),
                    requesterUserId,
                    requesterIsAdmin);
                break;
            case AiActionType.IMPROVE_WORK_EXPERIENCE:
                var work = ParseEntries<WorkDto>(text)
                    .Select(e => new WorkEntry(e.Employer, e.Title, e.StartDate, e.EndDate, e.Description))
                    .ToList();
                _cvService.UpdateWorkExperienceSection(
                    suggestion.CvId,
                    new WorkExperienceSectionRequest(work),
                    requesterUserId,
                    requesterIsAdmin);
                break;
            case AiActionType.IMPROVE_SKILLS:
                var skills = ParseEntries<SkillDto>(text)
                    .Select(e => new SkillEntry(e.Name, e.Level))
                    .ToList();
                _cvService.UpdateSkillsSection(
                    suggestion.CvId,
                    new SkillsSectionRequest(skills),
                    requesterUserId,
                    requesterIsAdmin);
                break;
            case AiActionType.EVALUATE_FIT:
            default:
                // Nothing to apply for an evaluation.
                break;
        }
    }

    // Extracts the improved summary from the { "summary": ..., "rationale": [...] } payload.
    // Falls back to the raw text so an older free-text suggestion still applies.
    private static string ParseSummary(string text)
    {
        try
        {
            var payload = JsonSerializer.Deserialize<SummaryDto>(text, EntryJsonOptions);
            return string.IsNullOrWhiteSpace(payload?.Summary) ? text : payload.Summary.Trim();
        }
        catch (JsonException)
        {
            return text;
        }
    }

    // Deserializes the { "entries": [ ... ] } payload the structured section prompts ask for.
    private static List<T> ParseEntries<T>(string text)
    {
        try
        {
            var payload = JsonSerializer.Deserialize<EntriesPayload<T>>(text, EntryJsonOptions);
            return payload?.Entries ?? new List<T>();
        }
        catch (JsonException)
        {
            throw new BadRequestException(
                "The AI suggestion could not be applied", "AI_SUGGESTION_UNREADABLE");
        }
    }

    private static readonly JsonSerializerOptions EntryJsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    private sealed record SummaryDto(string? Summary);

    private sealed record EntriesPayload<T>(List<T>? Entries);

    private sealed record EduDto(
        string? Institution, string? Degree, string? Field, string? StartYear, string? EndYear);

    private sealed record WorkDto(
        string? Title, string? Employer, string? StartDate, string? EndDate, string? Description);

    private sealed record SkillDto(string? Name, string? Level);

    public List<AiSuggestionResponse> ListSuggestions(long cvId, long requesterUserId, bool requesterIsAdmin)
    {
        _cvService.GetCv(cvId, requesterUserId, requesterIsAdmin);

        return _dbContext.AiSuggestions.AsNoTracking()
            .Where(suggestion => suggestion.CvId == cvId)
            .OrderByDescending(suggestion => suggestion.CreatedAt)
            .AsEnumerable()
            .Select(ToResponse)
            .ToList();
    }

    // Renders the section(s) relevant to an action as readable text for the prompt. Falls back to
    // the CV title when the targeted section is empty so the model always has something to work with.
    private static string ExtractSource(AiActionType actionType, CvResponse cv)
    {
        var content = cv.Content;
        return actionType switch
        {
            AiActionType.IMPROVE_SUMMARY => Fallback(content?.Summary, cv.Title),
            AiActionType.IMPROVE_EDUCATION => Fallback(FormatEducation(content?.Education), cv.Title),
            AiActionType.IMPROVE_WORK_EXPERIENCE => Fallback(FormatWork(content?.WorkExperience), cv.Title),
            AiActionType.IMPROVE_SKILLS => Fallback(FormatSkills(content?.Skills), cv.Title),
            AiActionType.EVALUATE_FIT => Fallback(FormatFullCv(content), cv.Title),
            _ => cv.Title,
        };
    }

    private static string Fallback(string? value, string fallback) =>
        string.IsNullOrWhiteSpace(value) ? fallback : value.Trim();

    private static string FormatEducation(List<EducationEntry>? education)
    {
        if (education == null || education.Count == 0)
        {
            return string.Empty;
        }

        var builder = new StringBuilder();
        foreach (var entry in education)
        {
            var degree = string.Join(" – ", new[] { entry.Degree, entry.Field }.Where(part => !string.IsNullOrWhiteSpace(part)));
            var years = string.Join("–", new[] { entry.StartYear, entry.EndYear }.Where(part => !string.IsNullOrWhiteSpace(part)));
            builder.Append("- ").Append(degree);
            if (!string.IsNullOrWhiteSpace(entry.Institution))
            {
                builder.Append(" at ").Append(entry.Institution);
            }
            if (!string.IsNullOrWhiteSpace(years))
            {
                builder.Append(" (").Append(years).Append(')');
            }
            builder.AppendLine();
        }

        return builder.ToString().Trim();
    }

    private static string FormatWork(List<WorkEntry>? work)
    {
        if (work == null || work.Count == 0)
        {
            return string.Empty;
        }

        var builder = new StringBuilder();
        foreach (var entry in work)
        {
            var dates = string.Join(" – ", new[] { entry.StartDate, entry.EndDate }.Where(part => !string.IsNullOrWhiteSpace(part)));
            builder.Append("- ").Append(entry.Title);
            if (!string.IsNullOrWhiteSpace(entry.Employer))
            {
                builder.Append(" at ").Append(entry.Employer);
            }
            if (!string.IsNullOrWhiteSpace(dates))
            {
                builder.Append(" (").Append(dates).Append(')');
            }
            if (!string.IsNullOrWhiteSpace(entry.Description))
            {
                builder.Append(": ").Append(entry.Description);
            }
            builder.AppendLine();
        }

        return builder.ToString().Trim();
    }

    private static string FormatSkills(List<SkillEntry>? skills)
    {
        if (skills == null || skills.Count == 0)
        {
            return string.Empty;
        }

        var formatted = skills
            .Where(skill => !string.IsNullOrWhiteSpace(skill.Name))
            .Select(skill => string.IsNullOrWhiteSpace(skill.Level) ? skill.Name : $"{skill.Name} ({skill.Level})");
        return string.Join(", ", formatted);
    }

    private static string FormatFullCv(CvContent? content)
    {
        if (content == null)
        {
            return string.Empty;
        }

        var sections = new List<string>();
        if (!string.IsNullOrWhiteSpace(content.Summary))
        {
            sections.Add("Summary:\n" + content.Summary.Trim());
        }

        var education = FormatEducation(content.Education);
        if (!string.IsNullOrWhiteSpace(education))
        {
            sections.Add("Education:\n" + education);
        }

        var work = FormatWork(content.WorkExperience);
        if (!string.IsNullOrWhiteSpace(work))
        {
            sections.Add("Work experience:\n" + work);
        }

        var skills = FormatSkills(content.Skills);
        if (!string.IsNullOrWhiteSpace(skills))
        {
            sections.Add("Skills:\n" + skills);
        }

        return string.Join("\n\n", sections);
    }

    private static AiSuggestionResponse ToResponse(AiSuggestion suggestion)
    {
        return new AiSuggestionResponse(
            suggestion.Id,
            suggestion.CvId,
            suggestion.ActionType,
            suggestion.OriginalText,
            suggestion.SuggestedText,
            suggestion.Status,
            suggestion.CreatedAt);
    }
}

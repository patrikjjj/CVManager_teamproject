using System.Text;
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
        var suggestedText = await _aiService.SuggestAsync(actionType, source, jobPosition);

        var suggestion = new AiSuggestion
        {
            Cv = cv,
            CvId = cv.Id,
            ActionType = actionType,
            OriginalText = source,
            SuggestedText = suggestedText,
            Status = StatusPending,
        };

        _dbContext.AiSuggestions.Add(suggestion);
        _dbContext.SaveChanges();
        return ToResponse(suggestion);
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
                    suggestion.CvId, new SummarySectionRequest(text), requesterUserId, requesterIsAdmin);
                break;
            case AiActionType.IMPROVE_EDUCATION:
                // The section is a structured list; the AI returns prose, so we replace the section
                // with a single entry carrying the suggested text (renders as prose, not entries).
                _cvService.UpdateEducationSection(
                    suggestion.CvId,
                    new EducationSectionRequest(new List<EducationEntry> { new(null, text, null, null, null) }),
                    requesterUserId,
                    requesterIsAdmin);
                break;
            case AiActionType.IMPROVE_WORK_EXPERIENCE:
                _cvService.UpdateWorkExperienceSection(
                    suggestion.CvId,
                    new WorkExperienceSectionRequest(new List<WorkEntry> { new(null, null, null, null, text) }),
                    requesterUserId,
                    requesterIsAdmin);
                break;
            case AiActionType.IMPROVE_SKILLS:
                _cvService.UpdateSkillsSection(
                    suggestion.CvId,
                    new SkillsSectionRequest(new List<SkillEntry> { new(text, null) }),
                    requesterUserId,
                    requesterIsAdmin);
                break;
            case AiActionType.EVALUATE_FIT:
            default:
                // Nothing to apply for an evaluation.
                break;
        }
    }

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
            var years = string.Join("–", new[] { entry.StartYear?.ToString(), entry.EndYear?.ToString() }.Where(part => !string.IsNullOrWhiteSpace(part)));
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

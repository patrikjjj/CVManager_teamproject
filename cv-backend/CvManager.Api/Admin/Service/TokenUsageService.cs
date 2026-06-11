using CvManager.Admin.Dto;
using CvManager.Ai.Model;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Admin.Service;

// Read side of AI token tracking: aggregates and lists recorded usage for the admin
// reporting endpoint. The write side (recording usage, enforcing limits) lives in
// AiApplicationService, next to the AI call it measures.
public class TokenUsageService
{
    // Records are capped so the endpoint stays bounded; the summary totals are still
    // computed over the full filtered set. Callers needing more should narrow the filters.
    public const int MaxRecords = 500;

    private readonly AppDbContext _dbContext;

    public TokenUsageService(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public TokenUsageReportResponse GetUsage(TokenUsageQuery query)
    {
        var usages = _dbContext.AiTokenUsages.AsNoTracking();

        if (query.UserId.HasValue)
        {
            usages = usages.Where(usage => usage.UserId == query.UserId.Value);
        }

        if (query.ActionType.HasValue)
        {
            usages = usages.Where(usage => usage.ActionType == query.ActionType.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Model))
        {
            usages = usages.Where(usage => usage.Model == query.Model);
        }

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            usages = usages.Where(usage => usage.Status == query.Status);
        }

        if (query.From.HasValue)
        {
            usages = usages.Where(usage => usage.CreatedAt >= query.From.Value);
        }

        if (query.To.HasValue)
        {
            usages = usages.Where(usage => usage.CreatedAt < query.To.Value);
        }

        // Nullable selectors + coalesce: SUM over no rows is NULL on PostgreSQL.
        var summary = new TokenUsageSummaryResponse(
            usages.Count(),
            usages.Sum(usage => (long?)usage.PromptTokens) ?? 0,
            usages.Sum(usage => (long?)usage.CompletionTokens) ?? 0,
            usages.Sum(usage => (long?)usage.TotalTokens) ?? 0);

        var records = usages
            .OrderByDescending(usage => usage.CreatedAt)
            .ThenByDescending(usage => usage.Id)
            .Take(MaxRecords)
            .Select(usage => new TokenUsageRecordResponse(
                usage.Id,
                usage.UserId,
                usage.User.Email,
                usage.ActionType,
                usage.Model,
                usage.PromptTokens,
                usage.CompletionTokens,
                usage.TotalTokens,
                usage.CvId,
                usage.Status,
                usage.CreatedAt))
            .ToList();

        return new TokenUsageReportResponse(summary, records);
    }
}

// Filters for a usage report. Any unset field is not applied. The window is half-open:
// From is inclusive, To is exclusive.
public record TokenUsageQuery(
    long? UserId = null,
    AiActionType? ActionType = null,
    string? Model = null,
    string? Status = null,
    DateTime? From = null,
    DateTime? To = null);

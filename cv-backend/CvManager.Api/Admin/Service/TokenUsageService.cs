using CvManager.Admin.Dto;
using CvManager.Ai.Model;
using CvManager.Common.Pagination;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Admin.Service;

// Read side of AI token tracking: aggregates and lists recorded usage for the admin
// reporting endpoint. The write side (recording usage, enforcing limits) lives in
// AiApplicationService, next to the AI call it measures.
public class TokenUsageService
{
    // How many entries the top-models breakdown surfaces.
    public const int TopBreakdownLimit = 5;

    private const string HardFlag = "hard";
    private const string SoftFlag = "soft";

    private readonly AppDbContext _dbContext;

    public TokenUsageService(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public TokenUsageReportResponse GetUsage(TokenUsageQuery query, PageRequest pageRequest)
    {
        // The user list is always ordered by total tokens; sort fields aren't configurable.
        var normalized = pageRequest.Normalize("totalTokens", "desc");
        var usages = ApplyFilters(_dbContext.AiTokenUsages.AsNoTracking(), query);

        // Nullable selectors + coalesce: SUM over no rows is NULL on PostgreSQL.
        var summary = new TokenUsageSummaryResponse(
            usages.Count(),
            usages.Sum(usage => (long?)usage.PromptTokens) ?? 0,
            usages.Sum(usage => (long?)usage.CompletionTokens) ?? 0,
            usages.Sum(usage => (long?)usage.TotalTokens) ?? 0);

        var statusCounts = new TokenUsageStatusCountsResponse(
            usages.Count(usage => usage.Status == AiUsageStatus.Success),
            usages.Count(usage => usage.Status == AiUsageStatus.OverLimit),
            usages.Count(usage => usage.Status == AiUsageStatus.Blocked));

        var topModels = usages
            .GroupBy(usage => usage.Model)
            .Select(group => new
            {
                Model = group.Key,
                TotalTokens = group.Sum(usage => (long?)usage.TotalTokens) ?? 0
            })
            .ToList()
            .Where(model => model.TotalTokens > 0)
            .OrderByDescending(model => model.TotalTokens)
            .Take(TopBreakdownLimit)
            .Select(model => new TokenUsageModelBreakdownResponse(model.Model, model.TotalTokens))
            .ToList();

        // One aggregate row per user over the full filtered set. Sum-of-conditional (rather
        // than Any) keeps the projection translatable on real providers. Distinct users are
        // bounded by the user table, so materializing them and paging in memory is fine.
        var orderedUsers = usages
            .GroupBy(usage => new { usage.UserId, usage.User.Email })
            .Select(group => new
            {
                group.Key.UserId,
                group.Key.Email,
                PromptTokens = group.Sum(usage => (long?)usage.PromptTokens) ?? 0,
                CompletionTokens = group.Sum(usage => (long?)usage.CompletionTokens) ?? 0,
                TotalTokens = group.Sum(usage => (long?)usage.TotalTokens) ?? 0,
                BlockedCount = group.Sum(usage => usage.Status == AiUsageStatus.Blocked ? 1 : 0),
                OverLimitCount = group.Sum(usage => usage.Status == AiUsageStatus.OverLimit ? 1 : 0)
            })
            .ToList()
            .OrderByDescending(user => user.TotalTokens)
            .ThenBy(user => user.UserId)
            .Select(user => new TokenUsageUserBreakdownResponse(
                user.UserId,
                user.Email,
                user.PromptTokens,
                user.CompletionTokens,
                user.TotalTokens,
                Flag(user.BlockedCount > 0, user.OverLimitCount > 0)))
            .ToList();

        var pageItems = orderedUsers
            .Skip((normalized.Page - 1) * normalized.Size)
            .Take(normalized.Size)
            .ToList();

        long totalUsers = orderedUsers.Count;
        var users = new PageResponse<TokenUsageUserBreakdownResponse>(
            pageItems,
            normalized.Page,
            normalized.Size,
            totalUsers,
            totalUsers == 0 ? 0 : (int)Math.Ceiling(totalUsers / (double)normalized.Size));

        return new TokenUsageReportResponse(summary, statusCounts, topModels, users);
    }

    private static IQueryable<AiTokenUsage> ApplyFilters(IQueryable<AiTokenUsage> usages, TokenUsageQuery query)
    {
        if (query.UserId.HasValue)
        {
            usages = usages.Where(usage => usage.UserId == query.UserId.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.UserSearch))
        {
            var term = query.UserSearch.Trim().ToLower();
            usages = usages.Where(usage => usage.User.Email.ToLower().Contains(term));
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

        return usages;
    }

    private static string? Flag(bool hasBlocked, bool hasOverLimit)
    {
        if (hasBlocked)
        {
            return HardFlag;
        }

        return hasOverLimit ? SoftFlag : null;
    }
}

// Filters for a usage report. Any unset field is not applied. UserSearch matches the user's
// email (case-insensitive substring). The window is half-open: From is inclusive, To is
// exclusive.
public record TokenUsageQuery(
    long? UserId = null,
    string? UserSearch = null,
    AiActionType? ActionType = null,
    string? Model = null,
    string? Status = null,
    DateTime? From = null,
    DateTime? To = null);

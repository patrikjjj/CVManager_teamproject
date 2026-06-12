using CvManager.Common.Pagination;

namespace CvManager.Admin.Dto;

// Aggregate totals across the filtered usage set (computed over the full match, not just
// the returned page of users).
public record TokenUsageSummaryResponse(
    int TotalRecords,
    long PromptTokens,
    long CompletionTokens,
    long TotalTokens);

// Record counts by status across the filtered set.
public record TokenUsageStatusCountsResponse(
    int Success,
    int OverLimit,
    int Blocked);

// Per-user aggregate over the filtered set. LimitFlag is "hard" if any call was blocked,
// "soft" if any was served while over the limit, otherwise null.
public record TokenUsageUserBreakdownResponse(
    long UserId,
    string? UserEmail,
    long PromptTokens,
    long CompletionTokens,
    long TotalTokens,
    string? LimitFlag);

// Per-model token total over the filtered set.
public record TokenUsageModelBreakdownResponse(
    string Model,
    long TotalTokens);

// Summary, status counts and top models are computed over the full filtered set; Users is
// a single page of the per-user usage list, ordered by total tokens descending.
public record TokenUsageReportResponse(
    TokenUsageSummaryResponse Summary,
    TokenUsageStatusCountsResponse StatusCounts,
    IReadOnlyList<TokenUsageModelBreakdownResponse> TopModels,
    PageResponse<TokenUsageUserBreakdownResponse> Users);

using CvManager.Ai.Model;

namespace CvManager.Admin.Dto;

// Aggregate totals across the filtered usage set (computed over the full match, not just
// the returned page of records).
public record TokenUsageSummaryResponse(
    int TotalRecords,
    long PromptTokens,
    long CompletionTokens,
    long TotalTokens);

public record TokenUsageRecordResponse(
    long Id,
    long UserId,
    string? UserEmail,
    AiActionType ActionType,
    string Model,
    int PromptTokens,
    int CompletionTokens,
    int TotalTokens,
    long? CvId,
    string Status,
    DateTime CreatedAt);

public record TokenUsageReportResponse(
    TokenUsageSummaryResponse Summary,
    IReadOnlyList<TokenUsageRecordResponse> Records);

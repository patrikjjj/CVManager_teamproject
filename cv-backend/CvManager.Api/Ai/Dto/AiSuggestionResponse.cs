using CvManager.Ai.Model;

namespace CvManager.Ai.Dto;

public record AiSuggestionResponse(
    long Id,
    long CvId,
    AiActionType ActionType,
    string OriginalText,
    string SuggestedText,
    string Status,
    DateTime CreatedAt);

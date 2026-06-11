using CvManager.Common.Validation;

namespace CvManager.Ai.Dto;

// Status is one of: PENDING, ACCEPTED, DISMISSED.
public record UpdateSuggestionStatusRequest(
    [NotBlank]
    string? Status);

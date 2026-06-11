using CvManager.Common.Validation;

namespace CvManager.Ai.Dto;

public record EvaluateFitRequest(
    [NotBlank]
    string? JobPosition);

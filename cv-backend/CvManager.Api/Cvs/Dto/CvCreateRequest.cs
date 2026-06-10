using CvManager.Common.Validation;

namespace CvManager.Cvs.Dto;

public record CvCreateRequest(
    [NotBlank]
    string? Title,
    long? OwnerUserId,
    CvContent? Content);

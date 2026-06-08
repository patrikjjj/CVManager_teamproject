using CvManager.Common.Validation;

namespace CvManager.Cvs.Dto;

public record CvUpdateRequest(
    [NotBlank]
    string? Title,
    [NotBlank]
    string? UploadedHtmlFilePath);

using System.ComponentModel.DataAnnotations;
using CvManager.Common.Validation;

namespace CvManager.Cvs.Dto;

public record CvCreateRequest(
    [Required(ErrorMessage = "must not be null")]
    long? OwnerUserId,
    [NotBlank]
    string? Title,
    [NotBlank]
    string? UploadedHtmlFilePath);

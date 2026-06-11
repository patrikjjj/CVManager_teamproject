using System.ComponentModel.DataAnnotations;
using CvManager.Common.Validation;

namespace CvManager.Cvs.Dto;

public record CvCreateRequest(
    [NotBlank]
    [MaxLength(255)]
    string? Title,
    long? OwnerUserId,
    CvContent? Content);

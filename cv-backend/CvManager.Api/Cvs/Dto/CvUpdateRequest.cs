using System.ComponentModel.DataAnnotations;
using CvManager.Common.Validation;

namespace CvManager.Cvs.Dto;

public record CvUpdateRequest(
    [NotBlank]
    [MaxLength(255)]
    string? Title);

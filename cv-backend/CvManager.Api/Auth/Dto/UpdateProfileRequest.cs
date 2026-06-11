using System.ComponentModel.DataAnnotations;
using CvManager.Common.Validation;

namespace CvManager.Auth.Dto;

public record UpdateProfileRequest(
    [NotBlank]
    string? DisplayName,
    string? CurrentPassword,
    [MinLength(6, ErrorMessage = "must be at least 6 characters")]
    string? NewPassword);

using System.ComponentModel.DataAnnotations;
using CvManager.Common.Validation;

namespace CvManager.Users.Dto;

public record ResetUserPasswordRequest(
    [NotBlank]
    [MinLength(6, ErrorMessage = "must be at least 6 characters")]
    string? NewPassword);
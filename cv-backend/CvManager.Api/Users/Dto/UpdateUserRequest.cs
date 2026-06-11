using System.ComponentModel.DataAnnotations;
using CvManager.Common.Validation;

namespace CvManager.Users.Dto;

public record UpdateUserRequest(
    [NotBlank]
    [MaxLength(255)]
    [EmailAddress(ErrorMessage = "must be a well-formed email address")]
    string? Email,
    [NotBlank]
    [MaxLength(255)]
    string? DisplayName,
    [MinLength(6, ErrorMessage = "must be at least 6 characters")]
    string? Password);
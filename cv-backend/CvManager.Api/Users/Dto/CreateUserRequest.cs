using System.ComponentModel.DataAnnotations;
using CvManager.Common.Validation;

namespace CvManager.Users.Dto;

public record CreateUserRequest(
    [NotBlank]
    [MaxLength(255)]
    [EmailAddress(ErrorMessage = "must be a well-formed email address")]
    string? Email,
    [NotBlank]
    [MaxLength(255)]
    string? DisplayName,
    [NotBlank]
    [MinLength(6, ErrorMessage = "must be at least 6 characters")]
    string? Password,
    [Required]
    [MinLength(1, ErrorMessage = "must contain at least one role")]
    List<string>? Roles);
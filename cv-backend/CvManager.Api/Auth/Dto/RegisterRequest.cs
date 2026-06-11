using System.ComponentModel.DataAnnotations;
using CvManager.Common.Validation;

namespace CvManager.Auth.Dto;

public record RegisterRequest(
    [NotBlank]
    [MaxLength(255)]
    [EmailAddress(ErrorMessage = "must be a well-formed email address")]
    string? Email,
    [NotBlank]
    [MaxLength(255)]
    string? DisplayName,
    [NotBlank]
    [MinLength(8, ErrorMessage = "must be at least 8 characters")]
    string? Password);

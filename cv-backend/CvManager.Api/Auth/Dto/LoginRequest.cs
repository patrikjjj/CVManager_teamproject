using System.ComponentModel.DataAnnotations;
using CvManager.Common.Validation;

namespace CvManager.Auth.Dto;

public record LoginRequest(
    [NotBlank]
    [EmailAddress(ErrorMessage = "must be a well-formed email address")]
    string? Email,
    [NotBlank]
    string? Password);

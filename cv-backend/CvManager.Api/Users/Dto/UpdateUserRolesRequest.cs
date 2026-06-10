using System.ComponentModel.DataAnnotations;

namespace CvManager.Users.Dto;

public record UpdateUserRolesRequest(
    [Required]
    [MinLength(1, ErrorMessage = "must contain at least one role")]
    List<string>? Roles);
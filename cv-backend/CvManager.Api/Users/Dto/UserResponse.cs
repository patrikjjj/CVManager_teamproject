namespace CvManager.Users.Dto;

public record UserResponse(
    long Id,
    string Email,
    string DisplayName,
    bool Admin,
    List<string> Roles,
    DateTime CreatedAt);

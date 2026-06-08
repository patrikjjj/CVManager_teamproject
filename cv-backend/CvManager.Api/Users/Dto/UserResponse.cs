namespace CvManager.Users.Dto;

public record UserResponse(
    long Id,
    string Email,
    string DisplayName,
    bool Admin,
    DateTime CreatedAt);

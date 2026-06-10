namespace CvManager.Auth.Dto;

public record LoginResponse(
    long UserId,
    string Email,
    string DisplayName,
    bool Admin,
    List<string> Roles);

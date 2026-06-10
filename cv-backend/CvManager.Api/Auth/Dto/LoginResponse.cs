namespace CvManager.Auth.Dto;

public record LoginResponse(
    long UserId,
    string Email,
    string DisplayName,
    List<string> Roles,
    string Token);

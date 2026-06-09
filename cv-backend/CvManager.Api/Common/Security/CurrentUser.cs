namespace CvManager.Common.Security;

public record CurrentUser(
    long Id,
    string Email,
    string DisplayName,
    bool Admin);

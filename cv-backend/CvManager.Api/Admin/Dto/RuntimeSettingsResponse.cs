namespace CvManager.Admin.Dto;

public record RuntimeSettingsResponse(
    string ApplicationDisplayName,
    bool AiEnabled,
    int MaxCvsPerUser);

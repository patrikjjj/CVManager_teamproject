namespace CvManager.Admin.Dto;

public record AppSettingResponse(
    string Key,
    string Value,
    string? Description);

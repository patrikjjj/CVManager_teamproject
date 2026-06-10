namespace CvManager.Cvs.Dto;

public record CvResponse(
    long Id,
    long OwnerUserId,
    string OwnerEmail,
    string Title,
    string? UploadedHtmlFilePath,
    bool IsArchived,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    CvContent? Content);

namespace CvManager.Cvs.Dto;

public record CvResponse(
    long Id,
    long OwnerUserId,
    string OwnerEmail,
    string Title,
    string UploadedHtmlFilePath,
    DateTime CreatedAt,
    DateTime UpdatedAt);

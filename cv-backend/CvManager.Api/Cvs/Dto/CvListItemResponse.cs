namespace CvManager.Cvs.Dto;

public record CvListItemResponse(
    long Id,
    long OwnerUserId,
    string OwnerEmail,
    string Title,
    bool IsArchived,
    DateTime CreatedAt,
    DateTime UpdatedAt);

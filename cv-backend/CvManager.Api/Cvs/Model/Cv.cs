using CvManager.Users.Model;

namespace CvManager.Cvs.Model;

public class Cv
{
    public long Id { get; set; }

    public long OwnerUserId { get; set; }

    public virtual UserAccount Owner { get; set; } = null!;

    public string Title { get; set; } = string.Empty;

    public string? UploadedHtmlFilePath { get; set; }

    public string Content { get; set; } = "{}";

    public bool IsArchived { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }
}

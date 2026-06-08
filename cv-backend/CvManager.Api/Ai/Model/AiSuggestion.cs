using CvManager.Cvs.Model;

namespace CvManager.Ai.Model;

public class AiSuggestion
{
    public long Id { get; set; }

    public long CvId { get; set; }

    public virtual Cv Cv { get; set; } = null!;

    public AiActionType ActionType { get; set; }

    public string OriginalText { get; set; } = string.Empty;

    public string SuggestedText { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }
}

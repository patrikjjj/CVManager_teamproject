using CvManager.Cvs.Model;
using CvManager.Users.Model;

namespace CvManager.Ai.Model;

// One row per AI provider call, recording the tokens it consumed so usage can be
// reported and capped. Attributed to the user who triggered the action, the feature
// (action type) and the model that served it. Blocked attempts are recorded too (with
// zero tokens) for auditing.
public class AiTokenUsage
{
    public long Id { get; set; }

    public long UserId { get; set; }

    public virtual UserAccount User { get; set; } = null!;

    public AiActionType ActionType { get; set; }

    public string Model { get; set; } = string.Empty;

    public int PromptTokens { get; set; }

    public int CompletionTokens { get; set; }

    public int TotalTokens { get; set; }

    // Nullable: the call is always tied to a CV today, but keeping it optional avoids
    // losing usage history if a CV is later removed.
    public long? CvId { get; set; }

    public virtual Cv? Cv { get; set; }

    // One of AiUsageStatus: SUCCESS, OVER_LIMIT (soft mode, served but over the cap) or
    // BLOCKED (hard mode, rejected before reaching the provider).
    public string Status { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }
}

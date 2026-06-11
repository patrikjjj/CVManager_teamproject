namespace CvManager.Ai.Model;

public static class AiUsageStatus
{
    // The provider served the request within the configured limits.
    public const string Success = "SUCCESS";

    // Soft mode: the request was served even though a limit was already reached.
    public const string OverLimit = "OVER_LIMIT";

    // Hard mode: the request was rejected before reaching the provider; no tokens spent.
    public const string Blocked = "BLOCKED";
}

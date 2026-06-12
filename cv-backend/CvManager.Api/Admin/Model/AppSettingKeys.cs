namespace CvManager.Admin.Model;

public static class AppSettingKeys
{
    public const string ApplicationDisplayName = "application.displayName";
    public const string AiEnabled = "ai.enabled";
    public const string CvMaxPerUser = "cv.maxPerUser";

    // AI token usage tracking and limits (CVM-043).
    public const string AiTokenTrackingEnabled = "ai.tokenTracking.enabled";
    public const string AiTokenLimitMode = "ai.tokenLimit.mode";
    public const string AiTokenLimitPeriod = "ai.tokenLimit.period";
    public const string AiTokenLimitPerUser = "ai.tokenLimit.perUser";
    public const string AiTokenLimitGlobal = "ai.tokenLimit.global";
}

public static class AiTokenLimitModes
{
    // Reject the call once a limit is reached.
    public const string Hard = "hard";

    // Serve the call but flag it as over the limit.
    public const string Soft = "soft";
}

public static class AiTokenLimitPeriods
{
    public const string Daily = "daily";
    public const string Monthly = "monthly";
}

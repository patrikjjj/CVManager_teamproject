namespace CvManager.Common.Security;

// Maps the "app.as-is" configuration block.
public class AsIsSecurityOptions
{
    public const string SectionName = "App:AsIs";

    private string _demoTokenPrefix = "demo-token";

    public string DemoTokenPrefix
    {
        get => string.IsNullOrWhiteSpace(_demoTokenPrefix) ? "demo-token" : _demoTokenPrefix;
        set => _demoTokenPrefix = value;
    }
}

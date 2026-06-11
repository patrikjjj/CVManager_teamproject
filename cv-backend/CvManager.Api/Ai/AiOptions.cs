namespace CvManager.Ai;

// Maps the "Ai" configuration block (bound from appsettings / environment variables
// such as Ai__ApiKey). The client speaks the OpenAI "/chat/completions" dialect, so the
// same code works against the OpenAI API or any OpenAI-compatible endpoint: only ApiKey,
// BaseUrl and Model change.
public class AiOptions
{
    public const string SectionName = "Ai";

    // OpenAI's API endpoint. Must end with a trailing slash so the relative
    // "chat/completions" request path is appended (and not treated as absolute).
    private string _baseUrl = "https://api.openai.com/v1/";
    private string _model = "gpt-4o-mini";

    // When empty the application falls back to the mock provider.
    public string ApiKey { get; set; } = string.Empty;

    public string BaseUrl
    {
        get => string.IsNullOrWhiteSpace(_baseUrl)
            ? "https://api.openai.com/v1/"
            : _baseUrl;
        set => _baseUrl = value;
    }

    public string Model
    {
        get => string.IsNullOrWhiteSpace(_model) ? "gpt-4o-mini" : _model;
        set => _model = value;
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ApiKey);
}

namespace CvManager.Ai;

// Maps the "Ai" configuration block (bound from appsettings / environment variables
// such as Ai__ApiKey). The client speaks the OpenAI "/chat/completions" dialect, so the
// same code works against either Gemini's OpenAI-compatible endpoint or a real OpenAI key:
// only ApiKey, BaseUrl and Model change.
public class AiOptions
{
    public const string SectionName = "Ai";

    // Gemini's OpenAI-compatible endpoint. Must end with a trailing slash so the relative
    // "chat/completions" request path is appended (and not treated as absolute).
    private string _baseUrl = "https://generativelanguage.googleapis.com/v1beta/openai/";
    private string _model = "gemini-2.5-flash";

    // When empty the application falls back to the mock provider.
    public string ApiKey { get; set; } = string.Empty;

    public string BaseUrl
    {
        get => string.IsNullOrWhiteSpace(_baseUrl)
            ? "https://generativelanguage.googleapis.com/v1beta/openai/"
            : _baseUrl;
        set => _baseUrl = value;
    }

    public string Model
    {
        get => string.IsNullOrWhiteSpace(_model) ? "gemini-2.5-flash" : _model;
        set => _model = value;
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ApiKey);
}

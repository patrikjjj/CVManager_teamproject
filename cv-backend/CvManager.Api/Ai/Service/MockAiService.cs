using CvManager.Ai.Model;

namespace CvManager.Ai.Service;

// Used when no AI API key is configured (Ai__ApiKey empty). Keeps the feature demoable
// without a real provider, as allowed by the acceptance criteria.
public class MockAiService : IAiService
{
    public Task<string> SuggestAsync(AiActionType actionType, string input, string? jobPosition = null)
    {
        var label = actionType.ToString().ToLowerInvariant().Replace('_', ' ');
        var suffix = actionType == AiActionType.EVALUATE_FIT && !string.IsNullOrWhiteSpace(jobPosition)
            ? " (target role: " + jobPosition + ")"
            : string.Empty;

        return Task.FromResult("Mock " + label + " suggestion" + suffix
            + " for content from: " + input);
    }
}

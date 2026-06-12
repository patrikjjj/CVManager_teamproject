using System.Text.Json;
using CvManager.Ai.Model;

namespace CvManager.Ai.Service;

// Used when no AI API key is configured (Ai__ApiKey empty). Keeps the feature demoable
// without a real provider, as allowed by the acceptance criteria.
public class MockAiService : IAiService
{
    private const string MockModel = "mock";

    public Task<AiCompletion> SuggestAsync(AiActionType actionType, string input, string? jobPosition = null)
    {
        var text = BuildText(actionType, input, jobPosition);
        // No real provider is called, so approximate the token usage from the text length
        // (~4 characters per token) to keep usage tracking demoable without credentials.
        var usage = new AiTokenCount(EstimateTokens(input), EstimateTokens(text), EstimateTokens(input) + EstimateTokens(text));
        return Task.FromResult(new AiCompletion(text, usage, MockModel));
    }

    private static int EstimateTokens(string text) =>
        string.IsNullOrEmpty(text) ? 0 : Math.Max(1, text.Length / 4);

    private static string BuildText(AiActionType actionType, string input, string? jobPosition)
    {
        switch (actionType)
        {
            case AiActionType.EVALUATE_FIT:
                return MockEvaluation(jobPosition);
            case AiActionType.IMPROVE_SUMMARY:
                return JsonSerializer.Serialize(new
                {
                    summary = "Mock improved summary — configure an AI API key for a real suggestion.",
                    rationale = new[]
                    {
                        "Leads with the candidate's strongest, role-relevant experience",
                        "Replaces vague phrasing with concrete, active wording",
                    },
                });
            case AiActionType.IMPROVE_EDUCATION:
                return JsonSerializer.Serialize(new
                {
                    entries = new[]
                    {
                        new { institution = "University of Example", degree = "Bachelor", field = "Computer Science", startYear = "2020", endYear = "2024" },
                    },
                });
            case AiActionType.IMPROVE_WORK_EXPERIENCE:
                return JsonSerializer.Serialize(new
                {
                    entries = new[]
                    {
                        new { title = "Software Engineer", employer = "Acme Inc.", startDate = "Jan 2022", endDate = "Present", description = "Mock improved description — configure an AI API key for a real suggestion." },
                    },
                });
            case AiActionType.IMPROVE_SKILLS:
                return JsonSerializer.Serialize(new
                {
                    entries = new[]
                    {
                        new { name = "JavaScript", level = "3 years" },
                        new { name = "TypeScript", level = "2 years" },
                    },
                });
            default:
                var label = actionType.ToString().ToLowerInvariant().Replace('_', ' ');
                return "Mock " + label + " suggestion for content from: " + input;
        }
    }

    // Mirrors the JSON shape EVALUATE_FIT asks the real provider for, so the structured
    // result modal renders identically without a configured API key.
    private static string MockEvaluation(string? jobPosition)
    {
        var role = string.IsNullOrWhiteSpace(jobPosition) ? "the target role" : jobPosition.Trim();
        var payload = new
        {
            verdict = "Partial match",
            score = 62,
            summary = $"This is a mock evaluation for {role}. Configure an AI API key to get a real assessment "
                + "of how well the CV matches the role.",
            strengths = new[] { "Relevant educational background", "Clear, well-structured CV" },
            gaps = new[] { "Limited hands-on experience for the role", "Few role-specific keywords" },
            recommendations = new[]
            {
                "Add measurable achievements to recent experience",
                "Tailor the summary to the target role",
            },
            quickWins = new[] { "Mention the target role in the summary", "List the role's core skills" },
            betterFitRoles = new[] { "Junior " + role },
        };

        return JsonSerializer.Serialize(payload);
    }
}

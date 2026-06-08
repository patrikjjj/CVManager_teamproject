using CvManager.Ai.Model;

namespace CvManager.Ai.Service;

public class MockAiService : IAiService
{
    public string Suggest(AiActionType actionType, string input)
    {
        return "Mock " + actionType.ToString().ToLowerInvariant().Replace('_', ' ')
            + " suggestion for content from: " + input;
    }
}

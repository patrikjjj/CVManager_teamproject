using CvManager.Ai.Model;

namespace CvManager.Ai.Service;

public interface IAiService
{
    string Suggest(AiActionType actionType, string input);
}

using CvManager.Ai.Model;

namespace CvManager.Ai.Service;

public interface IAiService
{
    // jobPosition is only used by EVALUATE_FIT; section actions ignore it.
    Task<string> SuggestAsync(AiActionType actionType, string input, string? jobPosition = null);
}

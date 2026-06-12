using CvManager.Ai.Model;

namespace CvManager.Ai.Service;

public interface IAiService
{
    // jobPosition is only used by EVALUATE_FIT; section actions ignore it.
    // Returns the suggested text along with the token usage the provider reported.
    Task<AiCompletion> SuggestAsync(AiActionType actionType, string input, string? jobPosition = null);
}

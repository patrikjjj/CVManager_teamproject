namespace CvManager.Ai.Service;

// The outcome of a single AI provider call: the generated text plus the token usage and
// model the provider reported, so the caller can record consumption per request.
public sealed record AiCompletion(string Text, AiTokenCount Usage, string Model);

public sealed record AiTokenCount(int PromptTokens, int CompletionTokens, int TotalTokens);

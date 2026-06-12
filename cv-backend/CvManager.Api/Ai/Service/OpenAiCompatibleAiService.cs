using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using CvManager.Ai.Model;
using CvManager.Common.Exceptions;

namespace CvManager.Ai.Service;

// Calls an OpenAI-style "/chat/completions" endpoint. Targets the OpenAI API by default but
// works unchanged against any OpenAI-compatible endpoint; only AiOptions (base URL, key,
// model) differ. The base address and bearer token are configured on the typed HttpClient in
// Program.cs.
public class OpenAiCompatibleAiService : IAiService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    private readonly HttpClient _httpClient;
    private readonly AiOptions _options;

    public OpenAiCompatibleAiService(HttpClient httpClient, AiOptions options)
    {
        _httpClient = httpClient;
        _options = options;
    }

    public async Task<AiCompletion> SuggestAsync(AiActionType actionType, string input, string? jobPosition = null)
    {
        var request = new ChatCompletionRequest
        {
            Model = _options.Model,
            Messages =
            [
                new ChatMessage("system", AiPrompts.SystemPrompt(actionType)),
                new ChatMessage("user", AiPrompts.UserPrompt(actionType, input, jobPosition)),
            ],
            // Evaluate-fit and the structured section actions return a JSON object; the summary
            // rewrite returns plain prose.
            ResponseFormat = AiPrompts.UsesJsonResponse(actionType)
                ? new ResponseFormat("json_object")
                : null,
        };

        try
        {
            using var response = await _httpClient.PostAsJsonAsync("chat/completions", request, JsonOptions);
            if (!response.IsSuccessStatusCode)
            {
                throw new BadRequestException(
                    $"AI provider returned {(int)response.StatusCode}", "AI_PROVIDER_ERROR");
            }

            var completion = await response.Content.ReadFromJsonAsync<ChatCompletionResponse>(JsonOptions);
            var text = completion?.Choices?.FirstOrDefault()?.Message?.Content;
            if (string.IsNullOrWhiteSpace(text))
            {
                throw new BadRequestException("AI provider returned an empty response", "AI_EMPTY_RESPONSE");
            }

            // The provider reports authoritative token counts in the "usage" block; record them
            // rather than estimating. Missing usage falls back to zero so a quirky provider does
            // not break the call.
            var usage = completion?.Usage;
            var tokens = new AiTokenCount(
                usage?.PromptTokens ?? 0,
                usage?.CompletionTokens ?? 0,
                usage?.TotalTokens ?? 0);
            var model = string.IsNullOrWhiteSpace(completion?.Model) ? _options.Model : completion!.Model!;

            return new AiCompletion(text.Trim(), tokens, model);
        }
        catch (HttpRequestException exception)
        {
            throw new BadRequestException(
                "Could not reach the AI provider: " + exception.Message, "AI_PROVIDER_UNREACHABLE");
        }
        catch (TaskCanceledException)
        {
            throw new BadRequestException("The AI provider request timed out", "AI_PROVIDER_TIMEOUT");
        }
    }

    private sealed record ChatCompletionRequest
    {
        public string Model { get; init; } = string.Empty;

        public List<ChatMessage> Messages { get; init; } = [];

        [JsonPropertyName("response_format")]
        public ResponseFormat? ResponseFormat { get; init; }
    }

    private sealed record ResponseFormat([property: JsonPropertyName("type")] string Type);

    private sealed record ChatMessage(string Role, string Content);

    private sealed record ChatCompletionResponse
    {
        public List<Choice>? Choices { get; init; }

        public string? Model { get; init; }

        public Usage? Usage { get; init; }
    }

    private sealed record Choice
    {
        public ResponseMessage? Message { get; init; }
    }

    private sealed record ResponseMessage
    {
        public string? Content { get; init; }
    }

    // OpenAI returns token counts under snake_case keys, so they need explicit names
    // (the camelCase serializer policy would not map them).
    private sealed record Usage
    {
        [JsonPropertyName("prompt_tokens")]
        public int PromptTokens { get; init; }

        [JsonPropertyName("completion_tokens")]
        public int CompletionTokens { get; init; }

        [JsonPropertyName("total_tokens")]
        public int TotalTokens { get; init; }
    }
}

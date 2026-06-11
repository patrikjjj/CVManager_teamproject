using System.Text.Json;
using System.Text.Json.Serialization;
using CvManager.Cvs.Dto;
using CvManager.Cvs.Model;

namespace CvManager.Cvs.Mapper;

public class CvMapper
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public CvResponse ToResponse(Cv cv)
    {
        CvContent? content = null;
        if (!string.IsNullOrWhiteSpace(cv.Content) && cv.Content != "{}")
        {
            content = DeserializeContent(cv.Content);
        }

        return new CvResponse(
            cv.Id,
            cv.Owner.Id,
            cv.Owner.Email,
            cv.Title,
            cv.UploadedHtmlFilePath,
            cv.IsArchived,
            cv.CreatedAt,
            cv.UpdatedAt,
            content);
    }

    public string SerializeContent(CvContent content) =>
        JsonSerializer.Serialize(content, JsonOptions);

    public CvContent DeserializeContent(string? content)
    {
        if (string.IsNullOrWhiteSpace(content) || content == "{}")
        {
            return EmptyContent();
        }

        return JsonSerializer.Deserialize<CvContent>(content, JsonOptions) ?? EmptyContent();
    }

    private static CvContent EmptyContent() => new(null, null, null, null, null, null, null);
}

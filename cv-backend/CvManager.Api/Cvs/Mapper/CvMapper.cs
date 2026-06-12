using System.Net;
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

        var parsed = JsonSerializer.Deserialize<CvContent>(content, JsonOptions) ?? EmptyContent();
        return DecodeContent(parsed);
    }

    private static CvContent EmptyContent() => new(null, null, null, null, null, null, null);

    private static CvContent DecodeContent(CvContent content)
    {
        return new CvContent(
            Decode(content.PersonalDetails),
            Decode(content.Summary),
            DecodeEducationEntries(content.Education),
            DecodeWorkEntries(content.WorkExperience),
            DecodeSkills(content.Skills),
            DecodeLanguages(content.Languages),
            DecodeLinks(content.Links));
    }

    private static PersonalDetails? Decode(PersonalDetails? personalDetails)
    {
        if (personalDetails is null)
        {
            return null;
        }

        return new PersonalDetails(
            Decode(personalDetails.FullName),
            Decode(personalDetails.Email),
            Decode(personalDetails.Phone),
            Decode(personalDetails.Location));
    }

    private static List<EducationEntry>? DecodeEducationEntries(List<EducationEntry>? entries)
    {
        return entries?.Select(entry => new EducationEntry(
            Decode(entry.Institution),
            Decode(entry.Degree),
            Decode(entry.Field),
            entry.StartYear,
            entry.EndYear)).ToList();
    }

    private static List<WorkEntry>? DecodeWorkEntries(List<WorkEntry>? entries)
    {
        return entries?.Select(entry => new WorkEntry(
            Decode(entry.Employer),
            Decode(entry.Title),
            Decode(entry.StartDate),
            Decode(entry.EndDate),
            Decode(entry.Description))).ToList();
    }

    private static List<SkillEntry>? DecodeSkills(List<SkillEntry>? entries)
    {
        return entries?.Select(entry => new SkillEntry(
            Decode(entry.Name),
            Decode(entry.Level))).ToList();
    }

    private static List<LanguageEntry>? DecodeLanguages(List<LanguageEntry>? entries)
    {
        return entries?.Select(entry => new LanguageEntry(
            Decode(entry.Name),
            Decode(entry.Proficiency))).ToList();
    }

    private static List<LinkEntry>? DecodeLinks(List<LinkEntry>? entries)
    {
        return entries?.Select(entry => new LinkEntry(
            Decode(entry.Label),
            entry.Url)).ToList();
    }

    private static string? Decode(string? value)
    {
        return value is null ? null : WebUtility.HtmlDecode(value);
    }
}

using System.Text.Encodings.Web;
using CvManager.Cvs.Dto;

namespace CvManager.Common.Validation;

public static class CvContentSanitizer
{
    public static CvContent Sanitize(CvContent content)
    {
        return new CvContent(
            Sanitize(content.PersonalDetails),
            Sanitize(content.Summary),
            SanitizeEducationEntries(content.Education),
            SanitizeWorkEntries(content.WorkExperience),
            SanitizeSkills(content.Skills),
            SanitizeLanguages(content.Languages),
            SanitizeLinks(content.Links));
    }

    public static SummarySectionRequest Sanitize(SummarySectionRequest request)
    {
        return new SummarySectionRequest(Sanitize(request.Summary));
    }

    public static EducationSectionRequest Sanitize(EducationSectionRequest request)
    {
        return new EducationSectionRequest(SanitizeEducationEntries(request.Education));
    }

    public static WorkExperienceSectionRequest Sanitize(WorkExperienceSectionRequest request)
    {
        return new WorkExperienceSectionRequest(SanitizeWorkEntries(request.WorkExperience));
    }

    public static SkillsSectionRequest Sanitize(SkillsSectionRequest request)
    {
        return new SkillsSectionRequest(SanitizeSkills(request.Skills));
    }

    public static LanguagesSectionRequest Sanitize(LanguagesSectionRequest request)
    {
        return new LanguagesSectionRequest(SanitizeLanguages(request.Languages));
    }

    public static LinksSectionRequest Sanitize(LinksSectionRequest request)
    {
        return new LinksSectionRequest(SanitizeLinks(request.Links));
    }

    public static PersonalDetails? Sanitize(PersonalDetails? personalDetails)
    {
        if (personalDetails is null)
        {
            return null;
        }

        return new PersonalDetails(
            Sanitize(personalDetails.FullName),
            Sanitize(personalDetails.Email),
            Sanitize(personalDetails.Phone),
            Sanitize(personalDetails.Location));
    }

    public static EducationEntry Sanitize(EducationEntry entry)
    {
        return new EducationEntry(
            Sanitize(entry.Institution),
            Sanitize(entry.Degree),
            Sanitize(entry.Field),
            entry.StartYear,
            entry.EndYear);
    }

    public static WorkEntry Sanitize(WorkEntry entry)
    {
        return new WorkEntry(
            Sanitize(entry.Employer),
            Sanitize(entry.Title),
            Sanitize(entry.StartDate),
            Sanitize(entry.EndDate),
            Sanitize(entry.Description));
    }

    public static SkillEntry Sanitize(SkillEntry entry)
    {
        return new SkillEntry(Sanitize(entry.Name), Sanitize(entry.Level));
    }

    public static LanguageEntry Sanitize(LanguageEntry entry)
    {
        return new LanguageEntry(Sanitize(entry.Name), Sanitize(entry.Proficiency));
    }

    public static LinkEntry Sanitize(LinkEntry entry)
    {
        return new LinkEntry(Sanitize(entry.Label), entry.Url);
    }

    private static List<EducationEntry>? SanitizeEducationEntries(List<EducationEntry>? entries)
    {
        return entries?.Select(Sanitize).ToList();
    }

    private static List<WorkEntry>? SanitizeWorkEntries(List<WorkEntry>? entries)
    {
        return entries?.Select(Sanitize).ToList();
    }

    private static List<SkillEntry>? SanitizeSkills(List<SkillEntry>? entries)
    {
        return entries?.Select(Sanitize).ToList();
    }

    private static List<LanguageEntry>? SanitizeLanguages(List<LanguageEntry>? entries)
    {
        return entries?.Select(Sanitize).ToList();
    }

    private static List<LinkEntry>? SanitizeLinks(List<LinkEntry>? entries)
    {
        return entries?.Select(Sanitize).ToList();
    }

    private static string? Sanitize(string? value)
    {
        return value is null ? null : HtmlEncoder.Default.Encode(value);
    }
}
namespace CvManager.Cvs.Dto;

public record PersonalDetails(
    string? FullName,
    string? Email,
    string? Phone,
    string? Location);

public record EducationEntry(
    string? Institution,
    string? Degree,
    string? Field,
    int? StartYear,
    int? EndYear);

public record WorkEntry(
    string? Employer,
    string? Title,
    string? StartDate,
    string? EndDate,
    string? Description);

public record SkillEntry(string? Name, string? Level);
public record LanguageEntry(string? Name, string? Proficiency);
public record LinkEntry(string? Label, string? Url);

public record CvContent(
    PersonalDetails? PersonalDetails,
    string? Summary,
    List<EducationEntry>? Education,
    List<WorkEntry>? WorkExperience,
    List<SkillEntry>? Skills,
    List<LanguageEntry>? Languages,
    List<LinkEntry>? Links);

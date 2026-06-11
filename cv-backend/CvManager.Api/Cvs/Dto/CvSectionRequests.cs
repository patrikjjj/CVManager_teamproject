namespace CvManager.Cvs.Dto;

public record SummarySectionRequest(string? Summary);

public record EducationSectionRequest(List<EducationEntry>? Education);

public record WorkExperienceSectionRequest(List<WorkEntry>? WorkExperience);

public record SkillsSectionRequest(List<SkillEntry>? Skills);

public record LanguagesSectionRequest(List<LanguageEntry>? Languages);

public record LinksSectionRequest(List<LinkEntry>? Links);

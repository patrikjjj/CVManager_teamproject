using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using CvManager.Common.Validation;

namespace CvManager.Cvs.Dto;

public record PersonalDetails(
    [NotBlank]
    [MaxLength(255)]
    string? FullName,
    [NotBlank]
    [MaxLength(255)]
    [EmailAddress(ErrorMessage = "must be a well-formed email address")]
    string? Email,
    [NotBlank]
    [MaxLength(50)]
    string? Phone,
    [NotBlank]
    [MaxLength(255)]
    string? Location);

public record EducationEntry(
    [NotBlank]
    [MaxLength(255)]
    string? Institution,
    [NotBlank]
    [MaxLength(255)]
    string? Degree,
    [NotBlank]
    [MaxLength(255)]
    string? Field,
    [MaxLength(20)]
    [property: JsonConverter(typeof(FlexibleStringJsonConverter))]
    string? StartYear,
    [MaxLength(20)]
    [property: JsonConverter(typeof(FlexibleStringJsonConverter))]
    string? EndYear);

public record WorkEntry(
    [NotBlank]
    [MaxLength(255)]
    string? Employer,
    [NotBlank]
    [MaxLength(255)]
    string? Title,
    [MaxLength(50)]
    string? StartDate,
    [MaxLength(50)]
    string? EndDate,
    [MaxLength(2000)]
    string? Description);

public record SkillEntry(
    [NotBlank]
    [MaxLength(255)]
    string? Name,
    [MaxLength(255)]
    string? Level);

public record LanguageEntry(
    [NotBlank]
    [MaxLength(255)]
    string? Name,
    [MaxLength(255)]
    string? Proficiency);

public record LinkEntry(
    [NotBlank]
    [MaxLength(255)]
    string? Label,
    [NotBlank]
    [MaxLength(2048)]
    [HttpHttpsUrl(ErrorMessage = "must be an absolute http or https URL")]
    string? Url);

public record CvContent(
    PersonalDetails? PersonalDetails,
    [MaxLength(5000)]
    string? Summary,
    List<EducationEntry>? Education,
    List<WorkEntry>? WorkExperience,
    List<SkillEntry>? Skills,
    List<LanguageEntry>? Languages,
    List<LinkEntry>? Links);

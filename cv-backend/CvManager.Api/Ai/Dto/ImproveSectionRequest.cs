using CvManager.Common.Validation;

namespace CvManager.Ai.Dto;

// Section is one of: summary, education, work_experience, skills.
public record ImproveSectionRequest(
    [NotBlank]
    string? Section);

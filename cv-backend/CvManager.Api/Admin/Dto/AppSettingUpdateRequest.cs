using CvManager.Common.Validation;

namespace CvManager.Admin.Dto;

public record AppSettingUpdateRequest(
    [NotBlank]
    string? Value);

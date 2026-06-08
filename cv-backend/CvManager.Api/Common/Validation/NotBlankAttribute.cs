using System.ComponentModel.DataAnnotations;

namespace CvManager.Common.Validation;

// Mirrors jakarta.validation.constraints.@NotBlank: not null and contains at least one non-whitespace character.
[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter)]
public sealed class NotBlankAttribute : ValidationAttribute
{
    public NotBlankAttribute() : base("must not be blank")
    {
    }

    public override bool IsValid(object? value)
    {
        return value switch
        {
            null => false,
            string text => !string.IsNullOrWhiteSpace(text),
            _ => true
        };
    }
}

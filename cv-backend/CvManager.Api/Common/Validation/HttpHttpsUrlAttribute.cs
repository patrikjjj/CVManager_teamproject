using System.ComponentModel.DataAnnotations;

namespace CvManager.Common.Validation;

public sealed class HttpHttpsUrlAttribute : ValidationAttribute
{
    public HttpHttpsUrlAttribute() : base("must be an absolute http or https URL")
    {
    }

    public override bool IsValid(object? value)
    {
        if (value is not string text || string.IsNullOrWhiteSpace(text))
        {
            return false;
        }

        return Uri.TryCreate(text, UriKind.Absolute, out var uri)
            && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
    }
}
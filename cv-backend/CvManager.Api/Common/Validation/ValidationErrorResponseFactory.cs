using CvManager.Common.Exceptions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace CvManager.Common.Validation;

// Equivalent of GlobalExceptionHandler.handleValidation: turns model-binding/validation
// failures into the { message, code: VALIDATION_FAILED, details, timestamp } shape.
public static class ValidationErrorResponseFactory
{
    public static IActionResult Create(ActionContext context)
    {
        var details = context.ModelState
            .Where(entry => entry.Value is not null && entry.Value.Errors.Count > 0)
            .SelectMany(entry => entry.Value!.Errors
                .Select(error => $"{ToFieldName(entry.Key)}: {ToMessage(error)}"))
            .ToList();

        var body = ErrorResponse.Of("Validation failed", "VALIDATION_FAILED", details);
        return new ObjectResult(body) { StatusCode = StatusCodes.Status400BadRequest };
    }

    private static string ToFieldName(string key)
    {
        if (string.IsNullOrEmpty(key))
        {
            return key;
        }

        var name = key;
        var lastDot = name.LastIndexOf('.');
        if (lastDot >= 0)
        {
            name = name[(lastDot + 1)..];
        }

        if (name.Length > 0 && char.IsUpper(name[0]))
        {
            name = char.ToLowerInvariant(name[0]) + name[1..];
        }

        return name;
    }

    private static string ToMessage(ModelError error)
    {
        return string.IsNullOrEmpty(error.ErrorMessage) ? "is invalid" : error.ErrorMessage;
    }
}

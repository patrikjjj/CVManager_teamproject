namespace CvManager.Common.Exceptions;

public record ErrorResponse(
    string Message,
    string Code,
    IReadOnlyList<string> Details,
    DateTime Timestamp)
{
    public static ErrorResponse Of(string message, string code, IReadOnlyList<string> details)
    {
        return new ErrorResponse(message, code, details, DateTime.UtcNow);
    }
}

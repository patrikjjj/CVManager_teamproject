namespace CvManager.Common.Exceptions;

// Signals that a usage limit has been reached. Surfaced as HTTP 429.
public class TooManyRequestsException : Exception
{
    public TooManyRequestsException(string message, string code) : base(message)
    {
        Code = code;
    }

    public string Code { get; }
}

namespace CvManager.Common.Exceptions;

public class UnauthorizedRequestException : Exception
{
    public UnauthorizedRequestException(string message, string code) : base(message)
    {
        Code = code;
    }

    public string Code { get; }
}

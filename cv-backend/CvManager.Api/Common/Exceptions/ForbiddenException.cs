namespace CvManager.Common.Exceptions;

public class ForbiddenException : Exception
{
    public ForbiddenException(string message, string code) : base(message)
    {
        Code = code;
    }

    public string Code { get; }
}

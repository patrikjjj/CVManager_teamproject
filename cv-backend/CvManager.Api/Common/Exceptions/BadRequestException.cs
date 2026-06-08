namespace CvManager.Common.Exceptions;

public class BadRequestException : Exception
{
    public BadRequestException(string message, string code) : base(message)
    {
        Code = code;
    }

    public string Code { get; }
}

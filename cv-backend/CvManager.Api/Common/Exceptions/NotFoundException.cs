namespace CvManager.Common.Exceptions;

public class NotFoundException : Exception
{
    public NotFoundException(string message, string code) : base(message)
    {
        Code = code;
    }

    public string Code { get; }
}

namespace CvManager.Admin.Service;

// Maps the "app.admin" configuration block.
public class AdminOptions
{
    public const string SectionName = "App:Admin";

    private string _email = "admin@example.com";
    private string _password = "admin123";

    public string Email
    {
        get => string.IsNullOrWhiteSpace(_email) ? "admin@example.com" : _email;
        set => _email = value;
    }

    public string Password
    {
        get => string.IsNullOrWhiteSpace(_password) ? "admin123" : _password;
        set => _password = value;
    }
}

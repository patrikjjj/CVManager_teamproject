namespace CvManager.Admin.Service;

// Maps the "app.admin" configuration block.
public class AdminOptions
{
    public const string SectionName = "App:Admin";

    private string _email = "admin@example.com";
    public string Email
    {
        get => string.IsNullOrWhiteSpace(_email) ? "admin@example.com" : _email;
        set => _email = value;
    }
}

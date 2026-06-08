namespace CvManager.Cvs.Service;

// Maps the "app.cv" configuration block.
public class CvStorageOptions
{
    public const string SectionName = "App:Cv";

    private string _uploadDir = "uploads";

    public string UploadDir
    {
        get => string.IsNullOrWhiteSpace(_uploadDir) ? "uploads" : _uploadDir;
        set => _uploadDir = value;
    }
}

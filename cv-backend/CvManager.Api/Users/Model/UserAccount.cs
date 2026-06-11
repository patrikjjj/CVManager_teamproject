namespace CvManager.Users.Model;

public class UserAccount
{
    public long Id { get; set; }

    public string Email { get; set; } = string.Empty;

    public string DisplayName { get; set; } = string.Empty;

    public string PasswordHash { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime? DeletedAt { get; set; }
    
    public virtual ICollection<Role> Roles { get; set; } = new List<Role>();
}

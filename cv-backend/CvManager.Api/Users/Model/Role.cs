namespace CvManager.Users.Model;

public class Role 
{
    public long Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public virtual ICollection<UserAccount> Users { get; set; } = new List<UserAccoubt>();
}
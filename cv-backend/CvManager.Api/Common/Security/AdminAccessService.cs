using CvManager.Users.Model;

namespace CvManager.Common.Security;

// Defines what counts as an administrator. The roles stored in the database
// (role / user_role tables) are the single source of truth — there is no
// configuration- or column-based override.
public class AdminAccessService
{
    public bool IsAdmin(UserAccount user)
    {
        return user.Roles.Any(role =>
            string.Equals(role.Name, AppRoles.Admin, StringComparison.OrdinalIgnoreCase));
    }
}

using CvManager.Admin.Service;
using CvManager.Users.Model;

namespace CvManager.Common.Security;

public class AdminAccessService
{
    private readonly AdminOptions _adminOptions;

    public AdminAccessService(AdminOptions adminOptions)
    {
        _adminOptions = adminOptions;
    }

    public bool IsAdmin(UserAccount user)
    {
        return user.Admin
            || string.Equals(_adminOptions.Email, user.Email, StringComparison.OrdinalIgnoreCase);
    }
}

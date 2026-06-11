using CvManager.Common.Security;
using CvManager.Users.Model;
using Xunit;

namespace CvManager.Api.Tests.Admin;

public class AdminAuthorizationTests
{
    public void AdminAccessService_IsRoleBased()
    {
        var service = new AdminAccessService();
        var admin = new UserAccount
        {
            Roles = { new Role { Name = AppRoles.Admin } }
        };
        var regularUser = new UserAccount
        {
            Roles = { new Role { Name = AppRoles.User } }
        };

        Assert.True(service.IsAdmin(admin));
        Assert.False(service.IsAdmin(regularUser));
    }
}

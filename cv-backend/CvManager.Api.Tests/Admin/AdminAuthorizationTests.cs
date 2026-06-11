using CvManager.Admin.Controller;
using CvManager.Common.Security;
using CvManager.Users.Model;
using Microsoft.AspNetCore.Authorization;
using Xunit;

namespace CvManager.Api.Tests.Admin;

public class AdminAuthorizationTests
{
    [Fact]
    public void AdminSettingsController_RequiresAdminRole()
    {
        var authorizeAttribute = typeof(AdminSettingsController)
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true)
            .Cast<AuthorizeAttribute>()
            .Single();

        Assert.Equal(AppRoles.Admin, authorizeAttribute.Roles);
    }

    [Fact]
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

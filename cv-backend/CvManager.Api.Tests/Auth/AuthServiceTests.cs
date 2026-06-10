using CvManager.Auth.Dto;
using CvManager.Auth.Service;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
using CvManager.Data;
using CvManager.Users.Model;
using Microsoft.AspNetCore.Identity;
using Xunit;

namespace CvManager.Api.Tests.Auth;

public class AuthServiceTests
{
    private readonly PasswordHasher<UserAccount> _passwordHasher = new();

    [Fact]
    public void Login_WithValidPassword_ReturnsIdentityAdminFlagAndRoles()
    {
        using var dbContext = TestDbContextFactory.Create();
        var adminRole = new Role { Name = AppRoles.Admin };
        var userRole = new Role { Name = AppRoles.User };
        var user = AddUser(dbContext, "admin@example.com", "Admin User", "CorrectPassword123!", adminRole, userRole);
        var service = CreateService(dbContext);

        var response = service.Login(new LoginRequest("ADMIN@example.com", "CorrectPassword123!"));

        Assert.Equal(user.Id, response.UserId);
        Assert.Equal("admin@example.com", response.Email);
        Assert.Equal("Admin User", response.DisplayName);
        Assert.True(response.Admin);
        Assert.Contains(AppRoles.Admin, response.Roles);
        Assert.Contains(AppRoles.User, response.Roles);
    }

    [Fact]
    public void Login_WithInvalidPassword_ThrowsAuthInvalid()
    {
        using var dbContext = TestDbContextFactory.Create();
        AddUser(dbContext, "user@example.com", "Test User", "CorrectPassword123!", new Role { Name = AppRoles.User });
        var service = CreateService(dbContext);

        var exception = Assert.Throws<BadRequestException>(() =>
            service.Login(new LoginRequest("user@example.com", "WrongPassword123!")));

        Assert.Equal("AUTH_INVALID", exception.Code);
    }

    [Fact]
    public void Login_WithPlaintextStoredPassword_IsRejected()
    {
        using var dbContext = TestDbContextFactory.Create();
        dbContext.Users.Add(new UserAccount
        {
            Email = "user@example.com",
            DisplayName = "Test User",
            PasswordHash = "CorrectPassword123!",
            Roles = { new Role { Name = AppRoles.User } }
        });
        dbContext.SaveChanges();
        var service = CreateService(dbContext);

        var exception = Assert.Throws<BadRequestException>(() =>
            service.Login(new LoginRequest("user@example.com", "CorrectPassword123!")));

        Assert.Equal("AUTH_INVALID", exception.Code);
    }

    [Fact]
    public void LoginResponse_DoesNotExposePasswordHash()
    {
        var exposedPasswordMember = typeof(LoginResponse)
            .GetProperties()
            .Any(property => property.Name.Contains("Password", StringComparison.OrdinalIgnoreCase));

        Assert.False(exposedPasswordMember);
    }

    private UserAccount AddUser(
        AppDbContext dbContext,
        string email,
        string displayName,
        string password,
        params Role[] roles)
    {
        var user = new UserAccount
        {
            Email = email,
            DisplayName = displayName
        };
        user.PasswordHash = _passwordHasher.HashPassword(user, password);
        foreach (var role in roles)
        {
            user.Roles.Add(role);
        }

        dbContext.Users.Add(user);
        dbContext.SaveChanges();
        return user;
    }

    private AuthService CreateService(AppDbContext dbContext)
    {
        return new AuthService(dbContext, new AdminAccessService(), _passwordHasher);
    }
}

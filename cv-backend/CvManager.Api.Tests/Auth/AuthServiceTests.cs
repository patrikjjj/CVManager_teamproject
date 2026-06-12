using CvManager.Auth.Dto;
using CvManager.Auth.Service;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
using CvManager.Cvs.Model;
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
    public void Login_WithSoftDeletedUser_ThrowsAuthInvalid()
    {
        using var dbContext = TestDbContextFactory.Create();
        var user = AddUser(dbContext, "user@example.com", "Test User", "CorrectPassword123!", new Role { Name = AppRoles.User });
        user.DeletedAt = DateTime.Now;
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

    [Fact]
    public void Register_WithNewEmail_CreatesUserWithHashedPasswordAndUserRole()
    {
        using var dbContext = TestDbContextFactory.Create();
        dbContext.Roles.Add(new Role { Name = AppRoles.User });
        dbContext.SaveChanges();
        var service = CreateService(dbContext);

        var response = service.Register(
            new RegisterRequest("new@example.com", "New User", "SecurePass123!"));

        Assert.True(response.UserId > 0);
        Assert.Equal("new@example.com", response.Email);
        Assert.Equal("New User", response.DisplayName);
        Assert.False(response.Admin);
        Assert.Contains(AppRoles.User, response.Roles);
        Assert.DoesNotContain(AppRoles.Admin, response.Roles);

        var stored = dbContext.Users.Single(u => u.Email == "new@example.com");
        Assert.NotEqual("SecurePass123!", stored.PasswordHash);
        Assert.NotEqual(
            PasswordVerificationResult.Failed,
            _passwordHasher.VerifyHashedPassword(stored, stored.PasswordHash, "SecurePass123!"));
    }

    [Fact]
    public void Register_WithDuplicateEmail_ThrowsEmailTaken()
    {
        using var dbContext = TestDbContextFactory.Create();
        dbContext.Roles.Add(new Role { Name = AppRoles.User });
        dbContext.SaveChanges();
        AddUser(dbContext, "user@example.com", "Existing User", "CorrectPassword123!", new Role { Name = AppRoles.User });
        var service = CreateService(dbContext);

        var exception = Assert.Throws<BadRequestException>(() =>
            service.Register(new RegisterRequest("user@example.com", "New User", "SecurePass123!")));

        Assert.Equal("AUTH_EMAIL_TAKEN", exception.Code);
    }

    [Fact]
    public void Register_WithDuplicateEmailDifferentCasing_ThrowsEmailTaken()
    {
        using var dbContext = TestDbContextFactory.Create();
        dbContext.Roles.Add(new Role { Name = AppRoles.User });
        dbContext.SaveChanges();
        AddUser(dbContext, "user@example.com", "Existing User", "CorrectPassword123!", new Role { Name = AppRoles.User });
        var service = CreateService(dbContext);

        var exception = Assert.Throws<BadRequestException>(() =>
            service.Register(new RegisterRequest("USER@example.com", "New User", "SecurePass123!")));

        Assert.Equal("AUTH_EMAIL_TAKEN", exception.Code);
    }

    [Fact]
    public void UpdateProfile_ChangesDisplayNameAndRefreshesPasswordHash()
    {
        using var dbContext = TestDbContextFactory.Create();
        var user = AddUser(dbContext, "user@example.com", "Old Name", "CorrectPassword123!", new Role { Name = AppRoles.User });
        var oldHash = user.PasswordHash;
        var service = CreateService(dbContext);

        var response = service.UpdateProfile(
            user.Id,
            new UpdateProfileRequest("New Name", "CorrectPassword123!", "NewPassword123!"));

        var stored = dbContext.Users.Single(u => u.Id == user.Id);
        Assert.Equal("New Name", response.DisplayName);
        Assert.Equal("New Name", stored.DisplayName);
        Assert.NotEqual(oldHash, stored.PasswordHash);
        Assert.NotEqual(
            PasswordVerificationResult.Failed,
            _passwordHasher.VerifyHashedPassword(stored, stored.PasswordHash, "NewPassword123!"));
    }

    [Fact]
    public void UpdateProfile_WithWrongCurrentPassword_DoesNotChangePassword()
    {
        using var dbContext = TestDbContextFactory.Create();
        var user = AddUser(dbContext, "user@example.com", "Test User", "CorrectPassword123!", new Role { Name = AppRoles.User });
        var oldHash = user.PasswordHash;
        var service = CreateService(dbContext);

        var exception = Assert.Throws<BadRequestException>(() =>
            service.UpdateProfile(user.Id, new UpdateProfileRequest("Test User", "WrongPassword123!", "NewPassword123!")));

        Assert.Equal("PROFILE_CURRENT_PASSWORD_INVALID", exception.Code);
        Assert.Equal(oldHash, dbContext.Users.Single(u => u.Id == user.Id).PasswordHash);
    }

    [Fact]
    public void DeleteAccount_SoftDeletesUserAndPreventsLogin()
    {
        using var dbContext = TestDbContextFactory.Create();
        var user = AddUser(dbContext, "user@example.com", "Test User", "CorrectPassword123!", new Role { Name = AppRoles.User });
        dbContext.Cvs.Add(new Cv { Owner = user, OwnerUserId = user.Id, Title = "Test CV" });
        dbContext.SaveChanges();
        var service = CreateService(dbContext);

        service.DeleteAccount(user.Id);

        var stored = dbContext.Users.Single(u => u.Id == user.Id);
        Assert.NotNull(stored.DeletedAt);
        Assert.NotNull(dbContext.Cvs.Single(cv => cv.OwnerUserId == user.Id).DeletedAt);
        Assert.Equal(
            "AUTH_INVALID",
            Assert.Throws<BadRequestException>(() =>
                service.Login(new LoginRequest("user@example.com", "CorrectPassword123!"))).Code);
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

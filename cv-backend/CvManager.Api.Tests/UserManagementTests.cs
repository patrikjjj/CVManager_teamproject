using CvManager.Common.Exceptions;
using CvManager.Common.Pagination;
using CvManager.Common.Security;
using CvManager.Cvs.Model;
using CvManager.Data;
using CvManager.Users.Controller;
using CvManager.Users.Dto;
using CvManager.Users.Model;
using CvManager.Users.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CvManager.Api.Tests;

public class UserManagementTests
{
    private const long AdminId = 1;
    private const long AliceId = 2;
    private const long BobId = 3;

    [Fact]
    public void AdminCanListUsers()
    {
        var harness = CreateHarness();

        var users = harness.UserService.ListUsers(new PageRequest()).Items;

        Assert.Equal(3, users.Count);
        Assert.Contains(users, user => user.Email == "admin@example.com" && user.Roles.Contains(AppRoles.Admin));
        Assert.Contains(users, user => user.Email == "alice@example.com" && user.Roles.Contains(AppRoles.User));
        Assert.Contains(users, user => user.Email == "bob@example.com" && user.Roles.Contains(AppRoles.User));
    }

    [Fact]
    public void AdminCanChangeUsersRole()
    {
        var harness = CreateHarness();

        var updated = harness.UserService.UpdateUserRoles(
            AliceId,
            new UpdateUserRolesRequest(new List<string> { AppRoles.Admin }));

        Assert.Contains(AppRoles.Admin, updated.Roles);
        Assert.DoesNotContain(AppRoles.User, updated.Roles);
    }

    [Fact]
    public void AssigningAdminAndUserRolesKeepsOnlyAdminRole()
    {
        var harness = CreateHarness();

        var updated = harness.UserService.UpdateUserRoles(
            AliceId,
            new UpdateUserRolesRequest(new List<string> { AppRoles.Admin, AppRoles.User }));

        Assert.Equal(new List<string> { AppRoles.Admin }, updated.Roles);
    }

    [Fact]
    public void AdminSoftDeletesUser()
    {
        var harness = CreateHarness();

        harness.UserService.DeleteUser(BobId);

        var deleted = harness.DbContext.Users.Single(user => user.Id == BobId);
        var deletedCv = harness.DbContext.Cvs.Single(cv => cv.OwnerUserId == BobId);
        var listedUsers = harness.UserService.ListUsers(new PageRequest()).Items;

        Assert.NotNull(deleted.DeletedAt);
        Assert.NotNull(deletedCv.DeletedAt);
        Assert.DoesNotContain(listedUsers, user => user.Id == BobId);
    }

    [Fact]
    public void UserControllerRequiresAdminRole()
    {
        var authorize = typeof(UserController)
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true)
            .OfType<AuthorizeAttribute>()
            .SingleOrDefault();

        Assert.NotNull(authorize);
        Assert.Equal(AppRoles.Admin, authorize!.Roles);
    }

    [Fact]
    public void UpdateUserRolesRejectsUnknownRole()
    {
        var harness = CreateHarness();

        var exception = Assert.Throws<BadRequestException>(() =>
            harness.UserService.UpdateUserRoles(AliceId, new UpdateUserRolesRequest(new List<string> { "TEACHER" })));

        Assert.Equal("USER_ROLE_INVALID", exception.Code);
    }

    private static UserTestHarness CreateHarness()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var dbContext = new AppDbContext(options);

        var adminRole = new Role { Id = 1, Name = AppRoles.Admin };
        var userRole = new Role { Id = 2, Name = AppRoles.User };

        var hasher = new PasswordHasher<UserAccount>();

        var admin = new UserAccount
        {
            Id = AdminId,
            Email = "admin@example.com",
            DisplayName = "Admin User"
        };
        admin.PasswordHash = hasher.HashPassword(admin, "admin123");
        admin.Roles.Add(adminRole);

        var alice = new UserAccount
        {
            Id = AliceId,
            Email = "alice@example.com",
            DisplayName = "Alice Student"
        };
        alice.PasswordHash = hasher.HashPassword(alice, "user123");
        alice.Roles.Add(userRole);

        var bob = new UserAccount
        {
            Id = BobId,
            Email = "bob@example.com",
            DisplayName = "Bob Student"
        };
        bob.PasswordHash = hasher.HashPassword(bob, "user123");
        bob.Roles.Add(userRole);

        dbContext.Roles.AddRange(adminRole, userRole);
        dbContext.Users.AddRange(admin, alice, bob);
        dbContext.Cvs.Add(new Cv
        {
            Id = 1,
            Owner = bob,
            OwnerUserId = bob.Id,
            Title = "Bob CV"
        });
        dbContext.SaveChanges();

        var accessor = new FixedCurrentUserAccessor(
            new CurrentUser(AdminId, "admin@example.com", "Admin User", Admin: true));

        var service = new UserService(dbContext, accessor);
        return new UserTestHarness(dbContext, service);
    }

    private sealed record UserTestHarness(AppDbContext DbContext, UserService UserService);

    private sealed class FixedCurrentUserAccessor : ICurrentUserAccessor
    {
        private readonly CurrentUser _currentUser;

        public FixedCurrentUserAccessor(CurrentUser currentUser)
        {
            _currentUser = currentUser;
        }

        public CurrentUser GetRequiredUser()
        {
            return _currentUser;
        }
    }
}

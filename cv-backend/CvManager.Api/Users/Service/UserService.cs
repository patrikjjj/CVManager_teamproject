using CvManager.Common.Exceptions;
using CvManager.Common.Pagination;
using CvManager.Common.Security;
using CvManager.Data;
using CvManager.Users.Dto;
using CvManager.Users.Model;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Users.Service;

public class UserService
{
    private readonly AppDbContext _dbContext;
    private readonly IPasswordHasher<UserAccount> _passwordHasher;
    private readonly ICurrentUserAccessor _currentUserAccessor;

    public UserService(
        AppDbContext dbContext,
        IPasswordHasher<UserAccount> passwordHasher,
        ICurrentUserAccessor currentUserAccessor)
    {
        _dbContext = dbContext;
        _passwordHasher = passwordHasher;
        _currentUserAccessor = currentUserAccessor;
    }

    public PageResponse<UserResponse> ListUsers(PageRequest pageRequest)
    {
        var normalized = pageRequest.Normalize("id", "asc");
        var query = _dbContext.Users.AsNoTracking()
            .Include(user => user.Roles);
        var totalItems = query.LongCount();
        var users = ApplyUserSorting(query, normalized)
            .Skip((normalized.Page - 1) * normalized.Size)
            .Take(normalized.Size)
            .AsEnumerable()
            .Select(ToResponse)
            .ToList();

        return new PageResponse<UserResponse>(
            users,
            normalized.Page,
            normalized.Size,
            totalItems,
            totalItems == 0 ? 0 : (int)Math.Ceiling(totalItems / (double)normalized.Size));
    }

    public UserResponse GetUser(long id)
    {
        var user = _dbContext.Users.AsNoTracking()
            .Include(u => u.Roles)
            .FirstOrDefault(u => u.Id == id)
            ?? throw new NotFoundException("User not found", "USER_NOT_FOUND");
        return ToResponse(user);
    }

    public UserResponse CreateUser(CreateUserRequest request)
    {
        var email = (request.Email ?? string.Empty).Trim();
        EnsureEmailUnique(email);

        var user = new UserAccount
        {
            Email = email,
            DisplayName = (request.DisplayName ?? string.Empty).Trim()
        };

        user.PasswordHash = _passwordHasher.HashPassword(user, request.Password ?? string.Empty);
        user.Roles = ResolveRoles(request.Roles);

        _dbContext.Users.Add(user);
        _dbContext.SaveChanges();

        return GetUser(user.Id);
    }

    public UserResponse UpdateUser(long id, UpdateUserRequest request)
    {
        var user = _dbContext.Users
            .Include(u => u.Roles)
            .FirstOrDefault(u => u.Id == id)
            ?? throw new NotFoundException("User not found", "USER_NOT_FOUND");

        var email = (request.Email ?? string.Empty).Trim();
        EnsureEmailUnique(email, id);

        user.Email = email;
        user.DisplayName = (request.DisplayName ?? string.Empty).Trim();

        if (request.Password is not null)
        {
            if (string.IsNullOrWhiteSpace(request.Password))
            {
                throw new BadRequestException("Password cannot be blank", "USER_PASSWORD_BLANK");
            }

            user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);
        }

        _dbContext.SaveChanges();
        return ToResponse(user);
    }

    public UserResponse UpdateUserRoles(long id, UpdateUserRolesRequest request)
    {
        var user = _dbContext.Users
            .Include(u => u.Roles)
            .FirstOrDefault(u => u.Id == id)
            ?? throw new NotFoundException("User not found", "USER_NOT_FOUND");

        var nextRoles = ResolveRoles(request.Roles);
        var currentUser = _currentUserAccessor.GetRequiredUser();
        if (currentUser.Id == id && !nextRoles.Any(role => role.Name == AppRoles.Admin))
        {
            throw new BadRequestException(
                "You cannot remove your own admin role",
                "USER_SELF_ROLE_DOWNGRADE_FORBIDDEN");
        }

        user.Roles.Clear();
        foreach (var role in nextRoles)
        {
            user.Roles.Add(role);
        }

        _dbContext.SaveChanges();
        return ToResponse(user);
    }

    public void ResetUserPassword(long id, ResetUserPasswordRequest request)
    {
        var user = _dbContext.Users
            .FirstOrDefault(u => u.Id == id)
            ?? throw new NotFoundException("User not found", "USER_NOT_FOUND");

        user.PasswordHash = _passwordHasher.HashPassword(user, request.NewPassword ?? string.Empty);
        _dbContext.SaveChanges();
    }

    public void DeleteUser(long id)
    {
        var user = _dbContext.Users
            .Include(u => u.Roles)
            .FirstOrDefault(u => u.Id == id)
            ?? throw new NotFoundException("User not found", "USER_NOT_FOUND");

        var currentUser = _currentUserAccessor.GetRequiredUser();
        if (currentUser.Id == id)
        {
            throw new BadRequestException(
                "You cannot delete your own account",
                "USER_SELF_DELETE_FORBIDDEN");
        }

        _dbContext.Users.Remove(user);
        _dbContext.SaveChanges();
    }

    private void EnsureEmailUnique(string email, long? ignoredUserId = null)
    {
        var normalized = email.ToLower();
        var duplicateExists = _dbContext.Users
            .Any(u => u.Email.ToLower() == normalized && (!ignoredUserId.HasValue || u.Id != ignoredUserId.Value));

        if (duplicateExists)
        {
            throw new BadRequestException("Email is already in use", "USER_EMAIL_TAKEN");
        }
    }

    private List<Role> ResolveRoles(List<string>? requestedRoles)
    {
        var normalizedNames = (requestedRoles ?? new List<string>())
            .Where(role => !string.IsNullOrWhiteSpace(role))
            .Select(role => role.Trim().ToUpperInvariant())
            .Distinct()
            .ToList();

        if (normalizedNames.Count == 0)
        {
            throw new BadRequestException("At least one role is required", "USER_ROLES_REQUIRED");
        }

        var roles = _dbContext.Roles
            .Where(role => normalizedNames.Contains(role.Name))
            .ToList();

        if (roles.Count != normalizedNames.Count)
        {
            var resolved = roles.Select(role => role.Name).ToHashSet();
            var missing = normalizedNames.Where(name => !resolved.Contains(name)).ToList();
            throw new BadRequestException(
                $"Unknown role(s): {string.Join(", ", missing)}",
                "USER_ROLE_INVALID");
        }

        return roles;
    }

    private static UserResponse ToResponse(UserAccount user)
    {
        var roles = user.Roles
            .Select(role => role.Name)
            .OrderBy(name => name)
            .ToList();
        var admin = roles.Contains(AppRoles.Admin);
        return new UserResponse(
            user.Id,
            user.Email,
            user.DisplayName,
            admin,
            roles,
            user.CreatedAt);
    }

    private static IOrderedQueryable<UserAccount> ApplyUserSorting(
        IQueryable<UserAccount> query,
        NormalizedPageRequest pageRequest)
    {
        return pageRequest.SortBy.ToLowerInvariant() switch
        {
            "id" => pageRequest.Descending
                ? query.OrderByDescending(user => user.Id)
                : query.OrderBy(user => user.Id),
            "email" => pageRequest.Descending
                ? query.OrderByDescending(user => user.Email).ThenByDescending(user => user.Id)
                : query.OrderBy(user => user.Email).ThenBy(user => user.Id),
            "displayname" => pageRequest.Descending
                ? query.OrderByDescending(user => user.DisplayName).ThenByDescending(user => user.Id)
                : query.OrderBy(user => user.DisplayName).ThenBy(user => user.Id),
            "createdat" => pageRequest.Descending
                ? query.OrderByDescending(user => user.CreatedAt).ThenByDescending(user => user.Id)
                : query.OrderBy(user => user.CreatedAt).ThenBy(user => user.Id),
            _ => throw new BadRequestException("Unsupported user sort field", "PAGINATION_SORT_FIELD_INVALID")
        };
    }
}

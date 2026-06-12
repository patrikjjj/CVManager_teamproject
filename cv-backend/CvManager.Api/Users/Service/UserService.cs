using CvManager.Common.Exceptions;
using CvManager.Common.Pagination;
using CvManager.Common.Security;
using CvManager.Data;
using CvManager.Users.Dto;
using CvManager.Users.Model;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Users.Service;

public class UserService
{
    private readonly AppDbContext _dbContext;
    private readonly ICurrentUserAccessor _currentUserAccessor;

    public UserService(
        AppDbContext dbContext,
        ICurrentUserAccessor currentUserAccessor)
    {
        _dbContext = dbContext;
        _currentUserAccessor = currentUserAccessor;
    }

    public PageResponse<UserResponse> ListUsers(PageRequest pageRequest)
    {
        EnsureCurrentAdmin();

        var normalized = pageRequest.Normalize("id", "asc");
        var query = _dbContext.Users.AsNoTracking()
            .Include(user => user.Roles)
            .Where(user => user.DeletedAt == null);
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

    public UserResponse UpdateUserRoles(long id, UpdateUserRolesRequest request)
    {
        EnsureCurrentAdmin();

        var user = _dbContext.Users
            .Include(u => u.Roles)
            .FirstOrDefault(u => u.Id == id && u.DeletedAt == null)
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

    public void DeleteUser(long id)
    {
        EnsureCurrentAdmin();

        var user = _dbContext.Users
            .Include(u => u.Roles)
            .FirstOrDefault(u => u.Id == id && u.DeletedAt == null)
            ?? throw new NotFoundException("User not found", "USER_NOT_FOUND");

        var currentUser = _currentUserAccessor.GetRequiredUser();
        if (currentUser.Id == id)
        {
            throw new BadRequestException(
                "You cannot delete your own account",
                "USER_SELF_DELETE_FORBIDDEN");
        }

        var deletedAt = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
        user.DeletedAt = deletedAt;
        foreach (var cv in _dbContext.Cvs.Where(cv => cv.OwnerUserId == id && cv.DeletedAt == null))
        {
            cv.DeletedAt = deletedAt;
        }

        _dbContext.SaveChanges();
    }

    private void EnsureCurrentAdmin()
    {
        var currentUser = _currentUserAccessor.GetRequiredUser();
        if (!currentUser.Admin)
        {
            throw new ForbiddenException("Admin role is required", "ADMIN_REQUIRED");
        }
    }

    private List<Role> ResolveRoles(List<string>? requestedRoles)
    {
        var normalizedNames = (requestedRoles ?? new List<string>())
            .Where(role => !string.IsNullOrWhiteSpace(role))
            .Select(role => role.Trim().ToUpperInvariant())
            .Distinct()
            .ToList();

        if (normalizedNames.Contains(AppRoles.Admin))
        {
            normalizedNames = new List<string> { AppRoles.Admin };
        }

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

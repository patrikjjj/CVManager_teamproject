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

    public UserService(AppDbContext dbContext)
    {
        _dbContext = dbContext;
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

    private static UserResponse ToResponse(UserAccount user)
    {
        var admin = user.Roles.Any(role => role.Name == AppRoles.Admin);
        return new UserResponse(
            user.Id,
            user.Email,
            user.DisplayName,
            admin,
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

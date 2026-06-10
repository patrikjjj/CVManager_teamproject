using CvManager.Common.Exceptions;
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

    public List<UserResponse> ListUsers()
    {
        return _dbContext.Users.AsNoTracking()
            .Include(user => user.Roles)
            .OrderBy(user => user.Id)
            .AsEnumerable()
            .Select(ToResponse)
            .ToList();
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
}

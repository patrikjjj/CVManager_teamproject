using CvManager.Common.Exceptions;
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
            .OrderBy(user => user.Id)
            .AsEnumerable()
            .Select(ToResponse)
            .ToList();
    }

    public UserResponse GetUser(long id)
    {
        var user = _dbContext.Users.AsNoTracking().FirstOrDefault(u => u.Id == id)
            ?? throw new NotFoundException("User not found", "USER_NOT_FOUND");
        return ToResponse(user);
    }

    private static UserResponse ToResponse(UserAccount user)
    {
        return new UserResponse(
            user.Id,
            user.Email,
            user.DisplayName,
            user.Admin,
            user.CreatedAt);
    }
}

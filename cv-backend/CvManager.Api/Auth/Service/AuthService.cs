using CvManager.Auth.Dto;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
using CvManager.Data;
using CvManager.Users.Model;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Auth.Service;

public class AuthService
{
    private readonly AppDbContext _dbContext;
    private readonly AdminAccessService _adminAccessService;
    private readonly IPasswordHasher<UserAccount> _passwordHasher;

    public AuthService(
        AppDbContext dbContext,
        AdminAccessService adminAccessService,
        IPasswordHasher<UserAccount> passwordHasher)
    {
        _dbContext = dbContext;
        _adminAccessService = adminAccessService;
        _passwordHasher = passwordHasher;
    }

    public LoginResponse Login(LoginRequest request)
    {
        var email = request.Email ?? string.Empty;
        var user = _dbContext.Users
            .Include(u => u.Roles)
            .AsNoTracking()
            .FirstOrDefault(u => u.Email.ToLower() == email.ToLower())
            ?? throw new BadRequestException("Invalid email or password", "AUTH_INVALID");

        if (!PasswordMatches(user, request.Password ?? string.Empty))
        {
            throw new BadRequestException("Invalid email or password", "AUTH_INVALID");
        }

        // Roles stored in the database are the single source of truth for
        // authorization; the admin flag is derived from them.
        var roles = user.Roles.Select(role => role.Name).ToList();
        var admin = _adminAccessService.IsAdmin(user);

        return new LoginResponse(user.Id, user.Email, user.DisplayName, admin, roles);
    }

    private bool PasswordMatches(UserAccount user, string password)
    {
        try
        {
            return _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, password)
                != PasswordVerificationResult.Failed;
        }
        catch (FormatException)
        {
            return false;
        }
    }
}

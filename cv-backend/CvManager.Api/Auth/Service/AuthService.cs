using CvManager.Admin.Service;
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
    private readonly AdminOptions _adminOptions;
    private readonly IPasswordHasher<UserAccount> _passwordHasher;

    public AuthService(
        AppDbContext dbContext,
        AdminOptions adminOptions,
        IPasswordHasher<UserAccount> passwordHasher)
    {
        _dbContext = dbContext;
        _adminOptions = adminOptions;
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

        var admin = user.Admin || string.Equals(_adminOptions.Email, user.Email, StringComparison.OrdinalIgnoreCase);
        var roles = user.Roles.Select(role => role.Name).ToList();
        if (admin && !roles.Contains(AppRoles.Admin))
        {
            roles.Add(AppRoles.Admin);
        }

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

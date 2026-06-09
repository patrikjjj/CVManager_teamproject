using CvManager.Admin.Service;
using CvManager.Auth.Dto;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
using CvManager.Data;
using CvManager.Users.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;

namespace CvManager.Auth.Service;

public class AuthService
{
    private readonly AppDbContext _dbContext;
    private readonly AsIsSecurityOptions _securityOptions;
    private readonly AdminOptions _adminOptions;
    private readonly IPasswordHasher<UserAccount> _passwordHasher;

    public AuthService(
        AppDbContext dbContext,
        AsIsSecurityOptions securityOptions,
        AdminOptions adminOptions,
        IPasswordHasher<UserAccount> passwordHasher)
    {
        _dbContext = dbContext;
        _securityOptions = securityOptions;
        _adminOptions = adminOptions;
        _passwordHasher = passwordHasher;
    }

    public LoginResponse Login(LoginRequest request)
    {
        var email = request.Email ?? string.Empty;
        var user = _dbContext.Users.AsNoTracking()
            .FirstOrDefault(u => u.Email.ToLower() == email.ToLower())
            ?? throw new BadRequestException("Invalid email or password", "AUTH_INVALID");

        if (!PasswordMatches(user, request.Password ?? string.Empty))
        {
            throw new BadRequestException("Invalid email or password", "AUTH_INVALID");
        }

        var token = _securityOptions.DemoTokenPrefix + "-" + user.Id;
        var admin = string.Equals(_adminOptions.Email, user.Email, StringComparison.OrdinalIgnoreCase);
        return new LoginResponse(user.Id, user.Email, user.DisplayName, admin, token);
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

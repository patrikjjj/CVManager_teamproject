using CvManager.Admin.Service;
using CvManager.Auth.Dto;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Auth.Service;

public class AuthService
{
    private readonly AppDbContext _dbContext;
    private readonly AsIsSecurityOptions _securityOptions;
    private readonly AdminOptions _adminOptions;

    public AuthService(
        AppDbContext dbContext,
        AsIsSecurityOptions securityOptions,
        AdminOptions adminOptions)
    {
        _dbContext = dbContext;
        _securityOptions = securityOptions;
        _adminOptions = adminOptions;
    }

    public LoginResponse Login(LoginRequest request)
    {
        var email = request.Email ?? string.Empty;
        var user = _dbContext.Users.AsNoTracking()
            .FirstOrDefault(u => u.Email.ToLower() == email.ToLower())
            ?? throw new BadRequestException("Invalid email or password", "AUTH_INVALID");

        if (user.Password != request.Password)
        {
            throw new BadRequestException("Invalid email or password", "AUTH_INVALID");
        }

        var token = _securityOptions.DemoTokenPrefix + "-" + user.Id;
        var admin = string.Equals(_adminOptions.Email, user.Email, StringComparison.OrdinalIgnoreCase);
        return new LoginResponse(user.Id, user.Email, user.DisplayName, admin, token);
    }
}

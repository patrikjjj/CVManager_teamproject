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
            .FirstOrDefault(u => u.DeletedAt == null && u.Email.ToLower() == email.ToLower())
            ?? throw new BadRequestException("Invalid email or password", "AUTH_INVALID");

        if (!PasswordMatches(user, request.Password ?? string.Empty))
        {
            throw new BadRequestException("Invalid email or password", "AUTH_INVALID");
        }

        return ToLoginResponse(user);
    }

    public LoginResponse Register(RegisterRequest request)
    {
        var email = request.Email ?? string.Empty;

        // Case-insensitive uniqueness check mirrors the email matching used in Login.
        var emailTaken = _dbContext.Users.Any(u => u.Email.ToLower() == email.ToLower());
        if (emailTaken)
        {
            throw new BadRequestException("Email is already registered", "AUTH_EMAIL_TAKEN");
        }

        // The USER role is seeded by migration; attach the existing row rather than creating a duplicate.
        var userRole = _dbContext.Roles.FirstOrDefault(role => role.Name == AppRoles.User)
            ?? throw new BadRequestException("Registration is unavailable", "AUTH_ROLE_MISSING");

        var user = new UserAccount
        {
            Email = email,
            DisplayName = request.DisplayName ?? string.Empty
        };
        user.PasswordHash = _passwordHasher.HashPassword(user, request.Password ?? string.Empty);
        user.Roles.Add(userRole);

        _dbContext.Users.Add(user);
        _dbContext.SaveChanges();

        // Roles in the database are the single source of truth for authorization.
        var roles = user.Roles.Select(role => role.Name).ToList();
        var admin = _adminAccessService.IsAdmin(user);

        return new LoginResponse(user.Id, user.Email, user.DisplayName, admin, roles);
    }

    public LoginResponse GetCurrentUser(long userId)
    {
        var user = _dbContext.Users
            .Include(u => u.Roles)
            .AsNoTracking()
            .FirstOrDefault(u => u.Id == userId && u.DeletedAt == null)
            ?? throw new UnauthorizedRequestException("Authentication is required", "AUTH_REQUIRED");

        return ToLoginResponse(user);
    }

    public LoginResponse UpdateProfile(long userId, UpdateProfileRequest request)
    {
        var user = _dbContext.Users
            .Include(u => u.Roles)
            .FirstOrDefault(u => u.Id == userId && u.DeletedAt == null)
            ?? throw new BadRequestException("Profile could not be updated", "PROFILE_NOT_FOUND");

        user.DisplayName = (request.DisplayName ?? string.Empty).Trim();

        if (request.NewPassword is not null)
        {
            if (string.IsNullOrWhiteSpace(request.NewPassword))
            {
                throw new BadRequestException("New password cannot be blank", "PROFILE_PASSWORD_BLANK");
            }

            if (string.IsNullOrWhiteSpace(request.CurrentPassword) || !PasswordMatches(user, request.CurrentPassword))
            {
                throw new BadRequestException("Current password is incorrect", "PROFILE_CURRENT_PASSWORD_INVALID");
            }

            user.PasswordHash = _passwordHasher.HashPassword(user, request.NewPassword);
        }

        _dbContext.SaveChanges();

        return ToLoginResponse(user);
    }

    public void DeleteAccount(long userId)
    {
        var user = _dbContext.Users
            .FirstOrDefault(u => u.Id == userId && u.DeletedAt == null)
            ?? throw new BadRequestException("Account could not be deleted", "PROFILE_NOT_FOUND");

        var deletedAt = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
        user.DeletedAt = deletedAt;
        foreach (var cv in _dbContext.Cvs.Where(cv => cv.OwnerUserId == userId && cv.DeletedAt == null))
        {
            cv.DeletedAt = deletedAt;
        }

        _dbContext.SaveChanges();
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

    private LoginResponse ToLoginResponse(UserAccount user)
    {
        // Roles stored in the database are the single source of truth for authorization.
        var roles = user.Roles.Select(role => role.Name).ToList();
        var admin = _adminAccessService.IsAdmin(user);

        return new LoginResponse(user.Id, user.Email, user.DisplayName, admin, roles);
    }
}

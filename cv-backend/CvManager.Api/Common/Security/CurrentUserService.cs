using CvManager.Common.Exceptions;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Common.Security;

public class CurrentUserService : ICurrentUserAccessor
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly AppDbContext _dbContext;
    private readonly AsIsSecurityOptions _securityOptions;
    private readonly AdminAccessService _adminAccessService;
    private CurrentUser? _cachedUser;

    public CurrentUserService(
        IHttpContextAccessor httpContextAccessor,
        AppDbContext dbContext,
        AsIsSecurityOptions securityOptions,
        AdminAccessService adminAccessService)
    {
        _httpContextAccessor = httpContextAccessor;
        _dbContext = dbContext;
        _securityOptions = securityOptions;
        _adminAccessService = adminAccessService;
    }

    public CurrentUser GetRequiredUser()
    {
        if (_cachedUser != null)
        {
            return _cachedUser;
        }

        var token = GetBearerToken();
        var expectedPrefix = _securityOptions.DemoTokenPrefix + "-";
        if (!token.StartsWith(expectedPrefix, StringComparison.Ordinal))
        {
            throw Unauthorized();
        }

        var userIdValue = token.Substring(expectedPrefix.Length);
        if (!long.TryParse(userIdValue, out var userId))
        {
            throw Unauthorized();
        }

        var user = _dbContext.Users.AsNoTracking()
            .FirstOrDefault(existingUser => existingUser.Id == userId)
            ?? throw Unauthorized();

        _cachedUser = new CurrentUser(
            user.Id,
            user.Email,
            user.DisplayName,
            _adminAccessService.IsAdmin(user));
        return _cachedUser;
    }

    private string GetBearerToken()
    {
        var authorization = _httpContextAccessor.HttpContext?.Request.Headers.Authorization.ToString();
        if (string.IsNullOrWhiteSpace(authorization))
        {
            throw Unauthorized();
        }

        const string bearerPrefix = "Bearer ";
        if (!authorization.StartsWith(bearerPrefix, StringComparison.OrdinalIgnoreCase))
        {
            throw Unauthorized();
        }

        var token = authorization.Substring(bearerPrefix.Length).Trim();
        if (string.IsNullOrWhiteSpace(token))
        {
            throw Unauthorized();
        }

        return token;
    }

    private static UnauthorizedRequestException Unauthorized()
    {
        return new UnauthorizedRequestException("Authentication is required", "AUTH_REQUIRED");
    }
}

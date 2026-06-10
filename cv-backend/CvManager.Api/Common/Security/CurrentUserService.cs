using System.Security.Claims;
using CvManager.Common.Exceptions;

namespace CvManager.Common.Security;

// Resolves the caller's identity from the authenticated cookie principal that the
// authentication middleware populates (see AuthController.Login, which signs in the
// claims). Ownership logic depends only on this abstraction, so the underlying auth
// scheme can change without touching CvService.
public class CurrentUserService : ICurrentUserAccessor
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private CurrentUser? _cachedUser;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public CurrentUser GetRequiredUser()
    {
        if (_cachedUser != null)
        {
            return _cachedUser;
        }

        var principal = _httpContextAccessor.HttpContext?.User;
        if (principal?.Identity?.IsAuthenticated != true)
        {
            throw Unauthorized();
        }

        var idValue = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!long.TryParse(idValue, out var userId))
        {
            throw Unauthorized();
        }

        // Admin is role-driven: the ADMIN role claim is the single source of truth,
        // populated at login from the user's database roles (see AuthService.Login).
        var admin = principal.IsInRole(AppRoles.Admin);

        _cachedUser = new CurrentUser(
            userId,
            principal.FindFirstValue(ClaimTypes.Email) ?? string.Empty,
            principal.FindFirstValue(ClaimTypes.Name) ?? string.Empty,
            admin);
        return _cachedUser;
    }

    private static UnauthorizedRequestException Unauthorized()
    {
        return new UnauthorizedRequestException("Authentication is required", "AUTH_REQUIRED");
    }
}

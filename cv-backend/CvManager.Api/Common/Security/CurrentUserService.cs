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

        var admin = string.Equals(
            principal.FindFirstValue("admin"), "true", StringComparison.OrdinalIgnoreCase);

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

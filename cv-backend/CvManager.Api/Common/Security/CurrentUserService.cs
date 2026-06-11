using System.Security.Claims;
using CvManager.Common.Exceptions;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Common.Security;

// Resolves the caller's identity from the authenticated cookie principal that the
// authentication middleware populates (see AuthController.Login, which signs in the
// claims). Ownership logic depends only on this abstraction, so the underlying auth
// scheme can change without touching CvService.
public class CurrentUserService : ICurrentUserAccessor
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly AppDbContext _dbContext;
    private CurrentUser? _cachedUser;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor, AppDbContext dbContext)
    {
        _httpContextAccessor = httpContextAccessor;
        _dbContext = dbContext;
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

        var user = _dbContext.Users
            .Include(candidate => candidate.Roles)
            .AsNoTracking()
            .FirstOrDefault(candidate => candidate.Id == userId && candidate.DeletedAt == null)
            ?? throw Unauthorized();

        // Roles stored in the database are the single source of truth for authorization.
        var admin = user.Roles.Any(role => role.Name == AppRoles.Admin);

        _cachedUser = new CurrentUser(
            userId,
            user.Email,
            user.DisplayName,
            admin);
        return _cachedUser;
    }

    private static UnauthorizedRequestException Unauthorized()
    {
        return new UnauthorizedRequestException("Authentication is required", "AUTH_REQUIRED");
    }
}

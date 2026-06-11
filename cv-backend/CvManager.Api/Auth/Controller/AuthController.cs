using System.Security.Claims;
using CvManager.Auth.Dto;
using CvManager.Auth.Service;
using CvManager.Common.Security;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Auth.Controller;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AuthService _authService;

    public AuthController(AuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<LoginResponse> Login([FromBody] LoginRequest request)
    {
        var result = _authService.Login(request);
        await SignInAsync(result);
        return result;
    }

    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<LoginResponse> Register([FromBody] RegisterRequest request)
    {
        var result = _authService.Register(request);
        await SignInAsync(result);
        return result;
    }

    private async Task SignInAsync(LoginResponse result)
    {
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, result.UserId.ToString()),
            new Claim(ClaimTypes.Email, result.Email),
            new Claim(ClaimTypes.Name, result.DisplayName)
        };
        // Role claims drive both endpoint authorization ([Authorize(Roles = ...)])
        // and CV ownership-bypass (CurrentUserService reads the ADMIN role).
        claims.AddRange(result.Roles.Select(role => new Claim(ClaimTypes.Role, role)));

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);

        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
    }

    [HttpGet("me")]
    [Authorize]
    public LoginResponse Me()
    {
        var userId = long.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "0");
        var email = User.FindFirstValue(ClaimTypes.Email) ?? string.Empty;
        var displayName = User.FindFirstValue(ClaimTypes.Name) ?? string.Empty;
        var roles = User.FindAll(ClaimTypes.Role).Select(claim => claim.Value).ToList();
        var admin = roles.Contains(AppRoles.Admin);
        return new LoginResponse(userId, email, displayName, admin, roles);
    }

    [HttpPut("profile")]
    [Authorize]
    public async Task<LoginResponse> UpdateProfile([FromBody] UpdateProfileRequest request)
    {
        var userId = long.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "0");
        var result = _authService.UpdateProfile(userId, request);
        await SignInAsync(result);
        return result;
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }
}

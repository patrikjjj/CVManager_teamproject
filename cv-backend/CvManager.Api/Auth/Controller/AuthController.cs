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
        // Role claims drive endpoint authorization ([Authorize(Roles = ...)]).
        claims.AddRange(result.Roles.Select(role => new Claim(ClaimTypes.Role, role)));

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);

        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
    }

    [HttpGet("me")]
    [Authorize]
    public LoginResponse GetCurrentSession()
    {
        var userId = long.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "0");
        return _authService.GetCurrentUser(userId);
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

    [HttpDelete("profile")]
    [Authorize]
    public async Task<IActionResult> DeleteProfile()
    {
        var userId = long.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "0");
        _authService.DeleteAccount(userId);
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }
}

using CvManager.Auth.Dto;
using CvManager.Auth.Service;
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
    public LoginResponse Login([FromBody] LoginRequest request)
    {
        return _authService.Login(request);
    }
}

using CvManager.Users.Dto;
using CvManager.Users.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Users.Controller;

[ApiController]
[Route("api/users")]
[Authorize]
public class UserController : ControllerBase
{
    private readonly UserService _userService;

    public UserController(UserService userService)
    {
        _userService = userService;
    }

    [HttpGet]
    public List<UserResponse> ListUsers()
    {
        return _userService.ListUsers();
    }

    [HttpGet("{id}")]
    public UserResponse GetUser(long id)
    {
        return _userService.GetUser(id);
    }
}

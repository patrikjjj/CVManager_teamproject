using CvManager.Common.Pagination;
using CvManager.Users.Dto;
using CvManager.Users.Service;
using CvManager.Common.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Users.Controller;

[ApiController]
[Route("api/users")]
[Authorize(Roles = AppRoles.Admin)]
public class UserController : ControllerBase
{
    private readonly UserService _userService;

    public UserController(UserService userService)
    {
        _userService = userService;
    }

    [HttpGet]
    public PageResponse<UserResponse> ListUsers(
        [FromQuery] int page = 1,
        [FromQuery] int size = 10,
        [FromQuery] string? sortBy = null,
        [FromQuery] string? sortDirection = null)
    {
        return _userService.ListUsers(new PageRequest(page, size, sortBy, sortDirection));
    }

    [HttpGet("{id}")]
    public UserResponse GetUser(long id)
    {
        return _userService.GetUser(id);
    }

    [HttpPost]
    public UserResponse CreateUser([FromBody] CreateUserRequest request)
    {
        return _userService.CreateUser(request);
    }

    [HttpPut("{id}")]
    public UserResponse UpdateUser(long id, [FromBody] UpdateUserRequest request)
    {
        return _userService.UpdateUser(id, request);
    }

    [HttpPut("{id}/roles")]
    public UserResponse UpdateUserRoles(long id, [FromBody] UpdateUserRolesRequest request)
    {
        return _userService.UpdateUserRoles(id, request);
    }

    [HttpPut("{id}/password")]
    public IActionResult ResetUserPassword(long id, [FromBody] ResetUserPasswordRequest request)
    {
        _userService.ResetUserPassword(id, request);
        return NoContent();
    }

    [HttpDelete("{id}")]
    public IActionResult DeleteUser(long id)
    {
        _userService.DeleteUser(id);
        return NoContent();
    }
}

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

    [HttpPut("{id}/roles")]
    public UserResponse UpdateUserRoles(long id, [FromBody] UpdateUserRolesRequest request)
    {
        return _userService.UpdateUserRoles(id, request);
    }

    [HttpDelete("{id}")]
    public IActionResult DeleteUser(long id)
    {
        _userService.DeleteUser(id);
        return NoContent();
    }
}

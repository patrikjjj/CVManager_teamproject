using CvManager.Ai.Dto;
using CvManager.Ai.Service;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
using CvManager.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Ai.Controller;

[ApiController]
[Route("api/cvs/{cvId}/ai-actions")]
[Authorize]
public class AiController : ControllerBase
{
    private readonly AiApplicationService _aiApplicationService;
    private readonly AppDbContext _dbContext;
    private readonly AsIsSecurityOptions _securityOptions;

    public AiController(
        AiApplicationService aiApplicationService,
        AppDbContext dbContext,
        AsIsSecurityOptions securityOptions)
    {
        _aiApplicationService = aiApplicationService;
        _dbContext = dbContext;
        _securityOptions = securityOptions;
    }

    [HttpGet("suggestions")]
    public List<AiSuggestionResponse> ListSuggestions(long cvId)
    {
        var user = ResolveCurrentUser();
        return _aiApplicationService.ListSuggestions(cvId, user.UserId, user.IsAdmin);
    }

    [HttpPost("improve-summary")]
    public ActionResult<AiSuggestionResponse> ImproveSummary(long cvId)
    {
        var user = ResolveCurrentUser();
        return StatusCode(StatusCodes.Status201Created, _aiApplicationService.ImproveSummary(cvId, user.UserId, user.IsAdmin));
    }

    private (long UserId, bool IsAdmin) ResolveCurrentUser()
    {
        if (!Request.Headers.TryGetValue("Authorization", out var headerValues))
        {
            throw new BadRequestException("Authentication required", "AUTH_REQUIRED");
        }

        var header = headerValues.FirstOrDefault() ?? string.Empty;
        if (!header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            throw new BadRequestException("Invalid authorization header", "AUTH_INVALID");
        }

        var token = header.Substring("Bearer ".Length).Trim();
        var prefix = _securityOptions.DemoTokenPrefix + "-";
        if (!token.StartsWith(prefix, StringComparison.Ordinal))
        {
            throw new BadRequestException("Invalid token", "AUTH_INVALID");
        }

        var idPart = token.Substring(prefix.Length);
        if (!long.TryParse(idPart, out var userId))
        {
            throw new BadRequestException("Invalid token", "AUTH_INVALID");
        }

        var user = _dbContext.Users.FirstOrDefault(u => u.Id == userId)
            ?? throw new BadRequestException("Invalid token user", "AUTH_INVALID");

        return (user.Id, user.Admin);
    }
}

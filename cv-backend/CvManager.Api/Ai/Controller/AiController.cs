using CvManager.Ai.Dto;
using CvManager.Ai.Service;
using CvManager.Common.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Ai.Controller;

[ApiController]
[Route("api/cvs/{cvId}/ai-actions")]
[Authorize]
public class AiController : ControllerBase
{
    private readonly AiApplicationService _aiApplicationService;
    private readonly ICurrentUserAccessor _currentUser;

    public AiController(AiApplicationService aiApplicationService, ICurrentUserAccessor currentUser)
    {
        _aiApplicationService = aiApplicationService;
        _currentUser = currentUser;
    }

    [HttpGet("suggestions")]
    public List<AiSuggestionResponse> ListSuggestions(long cvId)
    {
        var user = _currentUser.GetRequiredUser();
        return _aiApplicationService.ListSuggestions(cvId, user.Id, user.Admin);
    }

    [HttpPost("improve-summary")]
    public ActionResult<AiSuggestionResponse> ImproveSummary(long cvId)
    {
        var user = _currentUser.GetRequiredUser();
        return StatusCode(StatusCodes.Status201Created, _aiApplicationService.ImproveSummary(cvId, user.Id, user.Admin));
    }
}

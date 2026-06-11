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

    [HttpPost("improve-section")]
    public async Task<ActionResult<AiSuggestionResponse>> ImproveSection(long cvId, [FromBody] ImproveSectionRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        var suggestion = await _aiApplicationService.ImproveSection(request.Section, cvId, user.Id, user.Admin);
        return StatusCode(StatusCodes.Status201Created, suggestion);
    }

    [HttpPost("evaluate-fit")]
    public async Task<ActionResult<AiSuggestionResponse>> EvaluateFit(long cvId, [FromBody] EvaluateFitRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        var suggestion = await _aiApplicationService.EvaluateFit(request.JobPosition, cvId, user.Id, user.Admin);
        return StatusCode(StatusCodes.Status201Created, suggestion);
    }

    [HttpPatch("suggestions/{suggestionId}")]
    public AiSuggestionResponse UpdateSuggestionStatus(
        long cvId, long suggestionId, [FromBody] UpdateSuggestionStatusRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return _aiApplicationService.UpdateSuggestionStatus(cvId, suggestionId, request.Status, user.Id, user.Admin);
    }
}

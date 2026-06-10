using CvManager.Ai.Dto;
using CvManager.Ai.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Ai.Controller;

[ApiController]
[Route("api/cvs/{cvId}/ai-actions")]
[Authorize]
public class AiController : ControllerBase
{
    private readonly AiApplicationService _aiApplicationService;

    public AiController(AiApplicationService aiApplicationService)
    {
        _aiApplicationService = aiApplicationService;
    }

    [HttpGet("suggestions")]
    public List<AiSuggestionResponse> ListSuggestions(long cvId)
    {
        return _aiApplicationService.ListSuggestions(cvId);
    }

    [HttpPost("improve-summary")]
    public ActionResult<AiSuggestionResponse> ImproveSummary(long cvId)
    {
        return StatusCode(StatusCodes.Status201Created, _aiApplicationService.ImproveSummary(cvId));
    }
}

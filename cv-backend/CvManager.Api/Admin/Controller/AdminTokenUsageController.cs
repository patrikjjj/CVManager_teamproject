using CvManager.Admin.Dto;
using CvManager.Admin.Service;
using CvManager.Ai.Model;
using CvManager.Common.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Admin.Controller;

[ApiController]
[Route("api/admin/token-usage")]
[Authorize(Roles = AppRoles.Admin)]
public class AdminTokenUsageController : ControllerBase
{
    private readonly TokenUsageService _tokenUsageService;

    public AdminTokenUsageController(TokenUsageService tokenUsageService)
    {
        _tokenUsageService = tokenUsageService;
    }

    // Returns aggregate token totals plus the most recent matching records. All filters are
    // optional; the from/to window is half-open (from inclusive, to exclusive).
    [HttpGet]
    public TokenUsageReportResponse GetUsage(
        [FromQuery] long? userId,
        [FromQuery] AiActionType? actionType,
        [FromQuery] string? model,
        [FromQuery] string? status,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to)
    {
        return _tokenUsageService.GetUsage(
            new TokenUsageQuery(userId, actionType, model, status, from, to));
    }
}

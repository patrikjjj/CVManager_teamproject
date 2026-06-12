using CvManager.Admin.Dto;
using CvManager.Admin.Service;
using CvManager.Ai.Model;
using CvManager.Common.Pagination;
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

    // Returns aggregate token totals and breakdowns over the full filtered set, plus a single
    // page of the most recent matching records. All filters are optional; the from/to window
    // is half-open (from inclusive, to exclusive).
    [HttpGet]
    public TokenUsageReportResponse GetUsage(
        [FromQuery] long? userId,
        [FromQuery] string? userSearch,
        [FromQuery] AiActionType? actionType,
        [FromQuery] string? model,
        [FromQuery] string? status,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int page = 1,
        [FromQuery] int size = 20)
    {
        return _tokenUsageService.GetUsage(
            new TokenUsageQuery(
                UserId: userId,
                UserSearch: userSearch,
                ActionType: actionType,
                Model: model,
                Status: status,
                From: from,
                To: to),
            new PageRequest(page, size));
    }
}

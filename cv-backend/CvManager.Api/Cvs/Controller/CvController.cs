using System.Text;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
using CvManager.Cvs.Dto;
using CvManager.Cvs.Service;
using CvManager.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Cvs.Controller;

[ApiController]
[Route("api/cvs")]
[Authorize]
public class CvController : ControllerBase
{
    private readonly CvService _cvService;
    private readonly AppDbContext _dbContext;
    private readonly AsIsSecurityOptions _securityOptions;

    public CvController(CvService cvService, AppDbContext dbContext, AsIsSecurityOptions securityOptions)
    {
        _cvService = cvService;
        _dbContext = dbContext;
        _securityOptions = securityOptions;
    }

    [HttpGet]
    public List<CvResponse> ListCvs([FromQuery] long? ownerUserId, [FromQuery] bool archived = false)
    {
        var user = ResolveCurrentUser();
        return _cvService.ListCvs(user.UserId, user.IsAdmin, ownerUserId, archived);
    }

    [HttpGet("search")]
    public List<CvResponse> SearchCvs(
        [FromQuery] string q,
        [FromQuery] long? ownerUserId,
        [FromQuery] bool archived = false)
    {
        var user = ResolveCurrentUser();
        return _cvService.SearchCvs(q, user.UserId, user.IsAdmin, ownerUserId, archived);
    }

    [HttpGet("{id}")]
    public CvResponse GetCv(long id)
    {
        var user = ResolveCurrentUser();
        return _cvService.GetCv(id, user.UserId, user.IsAdmin);
    }

    [HttpGet("{id}/html")]
    [Produces("text/html")]
    public ContentResult GetCvHtml(long id)
    {
        var user = ResolveCurrentUser();
        return new ContentResult
        {
            Content = _cvService.GetUploadedHtml(id, user.UserId, user.IsAdmin),
            ContentType = "text/html",
            StatusCode = StatusCodes.Status200OK
        };
    }

    [HttpPost]
    public ActionResult<CvResponse> CreateCv([FromBody] CvCreateRequest request)
    {
        var user = ResolveCurrentUser();
        return StatusCode(StatusCodes.Status201Created, _cvService.CreateCv(request, user.UserId, user.IsAdmin));
    }

    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    public ActionResult<CvResponse> UploadCv(
        [FromForm] long? ownerUserId,
        [FromForm] string? title,
        [FromForm(Name = "file")] IFormFile? file)
    {
        var user = ResolveCurrentUser();
        return StatusCode(StatusCodes.Status201Created, _cvService.UploadHtmlCv(ownerUserId, title, file, user.UserId, user.IsAdmin));
    }

    [HttpPost("legacy-preview")]
    [Consumes("text/plain")]
    [Produces("text/html")]
    public async Task<ContentResult> LegacyPreview()
    {
        using var reader = new StreamReader(Request.Body, Encoding.UTF8);
        var input = await reader.ReadToEndAsync();
        return new ContentResult
        {
            Content = _cvService.BuildLegacyPreview(input),
            ContentType = "text/html",
            StatusCode = StatusCodes.Status200OK
        };
    }

    [HttpPut("{id}")]
    public CvResponse UpdateCv(long id, [FromBody] CvUpdateRequest request)
    {
        var user = ResolveCurrentUser();
        return _cvService.UpdateCv(id, request, user.UserId, user.IsAdmin);
    }

    [HttpPost("{id}/archive")]
    public CvResponse ArchiveCv(long id)
    {
        var user = ResolveCurrentUser();
        return _cvService.ArchiveCv(id, user.UserId, user.IsAdmin);
    }

    [HttpPost("{id}/restore")]
    public CvResponse RestoreCv(long id)
    {
        var user = ResolveCurrentUser();
        return _cvService.RestoreCv(id, user.UserId, user.IsAdmin);
    }

    [HttpDelete("{id}")]
    public IActionResult DeleteCv(long id)
    {
        var user = ResolveCurrentUser();
        _cvService.DeleteCv(id, user.UserId, user.IsAdmin);
        return NoContent();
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

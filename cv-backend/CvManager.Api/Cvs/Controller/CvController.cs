using System.Text;
using CvManager.Common.Pagination;
using CvManager.Common.Security;
using CvManager.Cvs.Dto;
using CvManager.Cvs.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Cvs.Controller;

[ApiController]
[Route("api/cvs")]
[Authorize]
public class CvController : ControllerBase
{
    private readonly CvService _cvService;
    private readonly ICurrentUserAccessor _currentUser;

    public CvController(CvService cvService, ICurrentUserAccessor currentUser)
    {
        _cvService = cvService;
        _currentUser = currentUser;
    }

    [HttpGet]
    public PageResponse<CvResponse> ListCvs(
        [FromQuery] long? ownerUserId,
        [FromQuery] bool archived = false,
        [FromQuery] int page = 1,
        [FromQuery] int size = 10,
        [FromQuery] string? sortBy = null,
        [FromQuery] string? sortDirection = null)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.ListCvs(user.Id, user.Admin, ownerUserId, archived, new PageRequest(page, size, sortBy, sortDirection));
    }

    [HttpGet("search")]
    public PageResponse<CvResponse> SearchCvs(
        [FromQuery] string q,
        [FromQuery] long? ownerUserId,
        [FromQuery] bool archived = false,
        [FromQuery] int page = 1,
        [FromQuery] int size = 10,
        [FromQuery] string? sortBy = null,
        [FromQuery] string? sortDirection = null)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.SearchCvsPage(q, user.Id, user.Admin, ownerUserId, archived, new PageRequest(page, size, sortBy, sortDirection));
    }

    [HttpGet("{id}")]
    public CvResponse GetCv(long id)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.GetCv(id, user.Id, user.Admin);
    }

    [HttpGet("{id}/html")]
    [Produces("text/html")]
    public ContentResult GetCvHtml(long id)
    {
        var user = _currentUser.GetRequiredUser();
        return new ContentResult
        {
            Content = _cvService.GetUploadedHtml(id, user.Id, user.Admin),
            ContentType = "text/html",
            StatusCode = StatusCodes.Status200OK
        };
    }

    [HttpPost]
    public ActionResult<CvResponse> CreateCv([FromBody] CvCreateRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return StatusCode(StatusCodes.Status201Created, _cvService.CreateCv(request, user.Id, user.Admin));
    }

    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    public ActionResult<CvResponse> UploadCv(
        [FromForm] long? ownerUserId,
        [FromForm] string? title,
        [FromForm(Name = "file")] IFormFile? file)
    {
        var user = _currentUser.GetRequiredUser();
        return StatusCode(StatusCodes.Status201Created, _cvService.UploadHtmlCv(ownerUserId, title, file, user.Id, user.Admin));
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
        var user = _currentUser.GetRequiredUser();
        return _cvService.UpdateCv(id, request, user.Id, user.Admin);
    }

    [HttpPost("{id}/archive")]
    public CvResponse ArchiveCv(long id)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.ArchiveCv(id, user.Id, user.Admin);
    }

    [HttpPost("{id}/restore")]
    public CvResponse RestoreCv(long id)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.RestoreCv(id, user.Id, user.Admin);
    }

    [HttpDelete("{id}")]
    public IActionResult DeleteCv(long id)
    {
        var user = _currentUser.GetRequiredUser();
        _cvService.DeleteCv(id, user.Id, user.Admin);
        return NoContent();
    }
}

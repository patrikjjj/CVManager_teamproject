using System.Text;
using CvManager.Cvs.Dto;
using CvManager.Cvs.Service;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Cvs.Controller;

[ApiController]
[Route("api/cvs")]
public class CvController : ControllerBase
{
    private readonly CvService _cvService;

    public CvController(CvService cvService)
    {
        _cvService = cvService;
    }

    [HttpGet]
    public List<CvResponse> ListCvs([FromQuery] long? ownerUserId, [FromQuery] bool archived = false)
    {
        return _cvService.ListCvs(ownerUserId, archived);
    }

    [HttpGet("search")]
    public List<CvResponse> SearchCvs(
        [FromQuery] string q,
        [FromQuery] long? ownerUserId,
        [FromQuery] bool archived = false)
    {
        return _cvService.SearchCvs(q, ownerUserId, archived);
    }

    [HttpGet("{id}")]
    public CvResponse GetCv(long id)
    {
        return _cvService.GetCv(id);
    }

    [HttpGet("{id}/html")]
    [Produces("text/html")]
    public ContentResult GetCvHtml(long id)
    {
        return new ContentResult
        {
            Content = _cvService.GetUploadedHtml(id),
            ContentType = "text/html",
            StatusCode = StatusCodes.Status200OK
        };
    }

    [HttpPost]
    public ActionResult<CvResponse> CreateCv([FromBody] CvCreateRequest request)
    {
        return StatusCode(StatusCodes.Status201Created, _cvService.CreateCv(request));
    }

    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    public ActionResult<CvResponse> UploadCv(
        [FromForm] long? ownerUserId,
        [FromForm] string? title,
        [FromForm(Name = "file")] IFormFile? file)
    {
        return StatusCode(StatusCodes.Status201Created, _cvService.UploadHtmlCv(ownerUserId, title, file));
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
        return _cvService.UpdateCv(id, request);
    }

    [HttpPost("{id}/archive")]
    public CvResponse ArchiveCv(long id)
    {
        return _cvService.ArchiveCv(id);
    }

    [HttpPost("{id}/restore")]
    public CvResponse RestoreCv(long id)
    {
        return _cvService.RestoreCv(id);
    }

    [HttpDelete("{id}")]
    public IActionResult DeleteCv(long id)
    {
        _cvService.DeleteCv(id);
        return NoContent();
    }
}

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
    public PageResponse<CvListItemResponse> ListCvs(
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
    public PageResponse<CvListItemResponse> SearchCvs(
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

    [HttpPost]
    public ActionResult<CvResponse> CreateCv([FromBody] CvCreateRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return StatusCode(StatusCodes.Status201Created, _cvService.CreateCv(request, user.Id, user.Admin));
    }

    [HttpPut("{id}")]
    public CvResponse UpdateCv(long id, [FromBody] CvUpdateRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.UpdateCv(id, request, user.Id, user.Admin);
    }

    [HttpPut("{id}/content")]
    public CvResponse UpdateCvContent(long id, [FromBody] CvContent content)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.UpdateCvContent(id, content, user.Id, user.Admin);
    }

    [HttpPut("{id}/sections/summary")]
    public CvResponse UpdateSummarySection(long id, [FromBody] SummarySectionRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.UpdateSummarySection(id, request, user.Id, user.Admin);
    }

    [HttpPut("{id}/sections/education")]
    public CvResponse UpdateEducationSection(long id, [FromBody] EducationSectionRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.UpdateEducationSection(id, request, user.Id, user.Admin);
    }

    [HttpPut("{id}/sections/work-experience")]
    public CvResponse UpdateWorkExperienceSection(long id, [FromBody] WorkExperienceSectionRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.UpdateWorkExperienceSection(id, request, user.Id, user.Admin);
    }

    [HttpPut("{id}/sections/skills")]
    public CvResponse UpdateSkillsSection(long id, [FromBody] SkillsSectionRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.UpdateSkillsSection(id, request, user.Id, user.Admin);
    }

    [HttpPut("{id}/sections/languages")]
    public CvResponse UpdateLanguagesSection(long id, [FromBody] LanguagesSectionRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.UpdateLanguagesSection(id, request, user.Id, user.Admin);
    }

    [HttpPut("{id}/sections/links")]
    public CvResponse UpdateLinksSection(long id, [FromBody] LinksSectionRequest request)
    {
        var user = _currentUser.GetRequiredUser();
        return _cvService.UpdateLinksSection(id, request, user.Id, user.Admin);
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

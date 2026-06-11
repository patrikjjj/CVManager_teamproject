using CvManager.Admin.Service;
using CvManager.Common.Exceptions;
using CvManager.Common.Pagination;
using CvManager.Common.Security;
using CvManager.Common.Validation;
using CvManager.Cvs.Dto;
using CvManager.Cvs.Mapper;
using CvManager.Cvs.Model;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Cvs.Service;

public class CvService
{
    private readonly AppDbContext _dbContext;
    private readonly CvMapper _cvMapper;
    private readonly AppSettingsService _appSettingsService;

    public CvService(
        AppDbContext dbContext,
        CvMapper cvMapper,
        AppSettingsService appSettingsService)
    {
        _dbContext = dbContext;
        _cvMapper = cvMapper;
        _appSettingsService = appSettingsService;
    }

    public PageResponse<CvListItemResponse> ListCvs(
        long requesterUserId,
        bool requesterIsAdmin,
        long? ownerUserId,
        bool archived,
        PageRequest pageRequest)
    {
        var scopedOwnerUserId = requesterUserId;
        var query = FilterCvs(scopedOwnerUserId, archived);
        return PageCvs(query, pageRequest);
    }

    public CvResponse GetCv(long id, long requesterUserId, bool requesterIsAdmin)
    {
        return _cvMapper.ToResponse(FindAccessibleCv(id, requesterUserId, requesterIsAdmin));
    }

    public List<CvListItemResponse> SearchCvs(
        string? q,
        long requesterUserId,
        bool requesterIsAdmin,
        long? ownerUserId,
        bool archived,
        PageRequest? pageRequest = null)
    {
        var scopedOwnerUserId = requesterUserId;

        if (string.IsNullOrWhiteSpace(q))
        {
            return ListCvs(requesterUserId, requesterIsAdmin, scopedOwnerUserId, archived, pageRequest ?? new PageRequest()).Items.ToList();
        }

        var term = q.Trim().ToLower();
        var page = PageCvs(FilterCvs(scopedOwnerUserId, archived)
            .Where(cv => cv.Title.ToLower().Contains(term)
                || cv.Owner.Email.ToLower().Contains(term)
                || cv.Owner.DisplayName.ToLower().Contains(term)
                || (cv.UploadedHtmlFilePath != null && cv.UploadedHtmlFilePath.ToLower().Contains(term))), pageRequest ?? new PageRequest());

        return page.Items.ToList();
    }

    public PageResponse<CvListItemResponse> SearchCvsPage(
        string? q,
        long requesterUserId,
        bool requesterIsAdmin,
        long? ownerUserId,
        bool archived,
        PageRequest pageRequest)
    {
        var scopedOwnerUserId = requesterUserId;
        var query = FilterCvs(scopedOwnerUserId, archived);

        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim().ToLower();
            query = query.Where(cv => cv.Title.ToLower().Contains(term)
                || cv.Owner.Email.ToLower().Contains(term)
                || cv.Owner.DisplayName.ToLower().Contains(term)
                || (cv.UploadedHtmlFilePath != null && cv.UploadedHtmlFilePath.ToLower().Contains(term)));
        }

        return PageCvs(query, pageRequest);
    }

    public CvResponse CreateCv(CvCreateRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var ownerUserId = requesterUserId;

        var owner = _dbContext.Users.FirstOrDefault(u => u.Id == ownerUserId)
            ?? throw new NotFoundException("Owner user not found", "USER_NOT_FOUND");

        EnsureCvLimitAllows(owner.Id);

        var cv = new Cv
        {
            Owner = owner,
            OwnerUserId = owner.Id,
            Title = request.Title!,
            Content = request.Content != null
                ? _cvMapper.SerializeContent(CvContentSanitizer.Sanitize(request.Content))
                : "{}"
        };

        _dbContext.Cvs.Add(cv);
        _dbContext.SaveChanges();
        return _cvMapper.ToResponse(cv);
    }

    public CvResponse UpdateCv(long id, CvUpdateRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var cv = FindAccessibleCv(id, requesterUserId, requesterIsAdmin);
        cv.Title = request.Title!;
        _dbContext.SaveChanges();
        return _cvMapper.ToResponse(cv);
    }

    public CvResponse UpdateCvContent(long id, CvContent content, long requesterUserId, bool requesterIsAdmin)
    {
        var cv = FindAccessibleCv(id, requesterUserId, requesterIsAdmin);
        cv.Content = _cvMapper.SerializeContent(CvContentSanitizer.Sanitize(content));
        _dbContext.SaveChanges();
        return _cvMapper.ToResponse(cv);
    }

    public CvResponse UpdateSummarySection(long id, SummarySectionRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var sanitized = CvContentSanitizer.Sanitize(request);
        return UpdateCvSection(id, requesterUserId, requesterIsAdmin, content => content with
        {
            Summary = sanitized.Summary
        });
    }

    public CvResponse UpdateEducationSection(long id, EducationSectionRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var sanitized = CvContentSanitizer.Sanitize(request);
        return UpdateCvSection(id, requesterUserId, requesterIsAdmin, content => content with
        {
            Education = sanitized.Education ?? new List<EducationEntry>()
        });
    }

    public CvResponse UpdateWorkExperienceSection(long id, WorkExperienceSectionRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var sanitized = CvContentSanitizer.Sanitize(request);
        return UpdateCvSection(id, requesterUserId, requesterIsAdmin, content => content with
        {
            WorkExperience = sanitized.WorkExperience ?? new List<WorkEntry>()
        });
    }

    public CvResponse UpdateSkillsSection(long id, SkillsSectionRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var sanitized = CvContentSanitizer.Sanitize(request);
        return UpdateCvSection(id, requesterUserId, requesterIsAdmin, content => content with
        {
            Skills = sanitized.Skills ?? new List<SkillEntry>()
        });
    }

    public CvResponse UpdateLanguagesSection(long id, LanguagesSectionRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var sanitized = CvContentSanitizer.Sanitize(request);
        return UpdateCvSection(id, requesterUserId, requesterIsAdmin, content => content with
        {
            Languages = sanitized.Languages ?? new List<LanguageEntry>()
        });
    }

    public CvResponse UpdateLinksSection(long id, LinksSectionRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var sanitized = CvContentSanitizer.Sanitize(request);
        return UpdateCvSection(id, requesterUserId, requesterIsAdmin, content => content with
        {
            Links = sanitized.Links ?? new List<LinkEntry>()
        });
    }

    public CvResponse ArchiveCv(long id, long requesterUserId, bool requesterIsAdmin)
    {
        var cv = FindAccessibleCv(id, requesterUserId, requesterIsAdmin);
        cv.IsArchived = true;
        _dbContext.SaveChanges();
        return _cvMapper.ToResponse(cv);
    }

    public CvResponse RestoreCv(long id, long requesterUserId, bool requesterIsAdmin)
    {
        var cv = FindAccessibleCv(id, requesterUserId, requesterIsAdmin);
        cv.IsArchived = false;
        _dbContext.SaveChanges();
        return _cvMapper.ToResponse(cv);
    }

    public void DeleteCv(long id, long requesterUserId, bool requesterIsAdmin)
    {
        var cv = FindAccessibleCv(id, requesterUserId, requesterIsAdmin);
        _dbContext.AiSuggestions.RemoveRange(_dbContext.AiSuggestions.Where(s => s.CvId == id));
        _dbContext.Cvs.Remove(cv);
        _dbContext.SaveChanges();
    }

    public Cv FindCv(long id)
    {
        return _dbContext.Cvs.Include(cv => cv.Owner).FirstOrDefault(cv => cv.Id == id)
            ?? throw new NotFoundException("CV not found", "CV_NOT_FOUND");
    }

    private Cv FindAccessibleCv(long id, long requesterUserId, bool requesterIsAdmin)
    {
        var cv = FindCv(id);
        if (cv.OwnerUserId != requesterUserId)
        {
            throw new NotFoundException("CV not found", "CV_NOT_FOUND");
        }
        return cv;
    }

    private IQueryable<Cv> FilterCvs(long? ownerUserId, bool archived)
    {
        var query = _dbContext.Cvs.AsNoTracking()
            .Where(cv => cv.IsArchived == archived);

        if (ownerUserId.HasValue)
        {
            query = query.Where(cv => cv.OwnerUserId == ownerUserId.Value);
        }

        return query;
    }

    private PageResponse<CvListItemResponse> PageCvs(IQueryable<Cv> query, PageRequest pageRequest)
    {
        var normalized = pageRequest.Normalize("updatedAt", "desc");
        var totalItems = query.LongCount();
        var cvs = ApplyCvSorting(query, normalized)
            .Skip((normalized.Page - 1) * normalized.Size)
            .Take(normalized.Size)
            .Select(cv => new CvListItemResponse(
                cv.Id,
                cv.OwnerUserId,
                cv.Owner.Email,
                cv.Title,
                cv.IsArchived,
                cv.CreatedAt,
                cv.UpdatedAt))
            .ToList();

        return new PageResponse<CvListItemResponse>(
            cvs,
            normalized.Page,
            normalized.Size,
            totalItems,
            CalculateTotalPages(totalItems, normalized.Size));
    }

    private static IOrderedQueryable<Cv> ApplyCvSorting(IQueryable<Cv> query, NormalizedPageRequest pageRequest)
    {
        return pageRequest.SortBy.ToLowerInvariant() switch
        {
            "title" => pageRequest.Descending
                ? query.OrderByDescending(cv => cv.Title).ThenByDescending(cv => cv.Id)
                : query.OrderBy(cv => cv.Title).ThenBy(cv => cv.Id),
            "owneremail" => pageRequest.Descending
                ? query.OrderByDescending(cv => cv.Owner.Email).ThenByDescending(cv => cv.Id)
                : query.OrderBy(cv => cv.Owner.Email).ThenBy(cv => cv.Id),
            "createdat" => pageRequest.Descending
                ? query.OrderByDescending(cv => cv.CreatedAt).ThenByDescending(cv => cv.Id)
                : query.OrderBy(cv => cv.CreatedAt).ThenBy(cv => cv.Id),
            "updatedat" => pageRequest.Descending
                ? query.OrderByDescending(cv => cv.UpdatedAt).ThenByDescending(cv => cv.Id)
                : query.OrderBy(cv => cv.UpdatedAt).ThenBy(cv => cv.Id),
            _ => throw new BadRequestException("Unsupported CV sort field", "PAGINATION_SORT_FIELD_INVALID")
        };
    }

    private static int CalculateTotalPages(long totalItems, int size)
    {
        return totalItems == 0 ? 0 : (int)Math.Ceiling(totalItems / (double)size);
    }

    private CvResponse UpdateCvSection(
        long id,
        long requesterUserId,
        bool requesterIsAdmin,
        Func<CvContent, CvContent> replaceSection)
    {
        var cv = FindAccessibleCv(id, requesterUserId, requesterIsAdmin);
        var content = _cvMapper.DeserializeContent(cv.Content);
        cv.Content = _cvMapper.SerializeContent(replaceSection(content));
        _dbContext.SaveChanges();
        return _cvMapper.ToResponse(cv);
    }

    private void EnsureCvLimitAllows(long ownerUserId)
    {
        var maxCvsPerUser = _appSettingsService.GetMaxCvsPerUser();
        var currentCount = _dbContext.Cvs.Count(cv => cv.OwnerUserId == ownerUserId);

        if (currentCount >= maxCvsPerUser)
        {
            throw new BadRequestException("Maximum number of CVs per user reached", "CV_LIMIT_REACHED");
        }
    }
}

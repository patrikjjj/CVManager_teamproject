using CvManager.Admin.Service;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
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

    public List<CvResponse> ListCvs(long requesterUserId, bool requesterIsAdmin, long? ownerUserId, bool archived)
    {
        var scopedOwnerUserId = requesterIsAdmin ? ownerUserId : requesterUserId;
        return FilterCvs(scopedOwnerUserId, archived)
            .OrderByDescending(cv => cv.UpdatedAt)
            .ToList()
            .Select(_cvMapper.ToResponse)
            .ToList();
    }

    public CvResponse GetCv(long id, long requesterUserId, bool requesterIsAdmin)
    {
        return _cvMapper.ToResponse(FindAccessibleCv(id, requesterUserId, requesterIsAdmin));
    }

    public List<CvResponse> SearchCvs(
        string? q,
        long requesterUserId,
        bool requesterIsAdmin,
        long? ownerUserId,
        bool archived)
    {
        var scopedOwnerUserId = requesterIsAdmin ? ownerUserId : requesterUserId;

        if (string.IsNullOrWhiteSpace(q))
        {
            return ListCvs(requesterUserId, requesterIsAdmin, scopedOwnerUserId, archived);
        }

        var term = q.Trim().ToLower();
        return FilterCvs(scopedOwnerUserId, archived)
            .Where(cv => cv.Title.ToLower().Contains(term)
                || cv.Owner.Email.ToLower().Contains(term)
                || cv.Owner.DisplayName.ToLower().Contains(term))
            .OrderByDescending(cv => cv.UpdatedAt)
            .ToList()
            .Select(_cvMapper.ToResponse)
            .ToList();
    }

    public CvResponse CreateCv(CvCreateRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var ownerUserId = requesterIsAdmin
            ? request.OwnerUserId ?? requesterUserId
            : requesterUserId;

        var owner = _dbContext.Users.FirstOrDefault(u => u.Id == ownerUserId)
            ?? throw new NotFoundException("Owner user not found", "USER_NOT_FOUND");

        EnsureCvLimitAllows(owner.Id);

        var cv = new Cv
        {
            Owner = owner,
            OwnerUserId = owner.Id,
            Title = request.Title!,
            Content = request.Content != null
                ? _cvMapper.SerializeContent(request.Content)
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
        cv.Content = _cvMapper.SerializeContent(content);
        _dbContext.SaveChanges();
        return _cvMapper.ToResponse(cv);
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
        if (!requesterIsAdmin && cv.OwnerUserId != requesterUserId)
        {
            throw new NotFoundException("CV not found", "CV_NOT_FOUND");
        }
        return cv;
    }

    private IQueryable<Cv> FilterCvs(long? ownerUserId, bool archived)
    {
        var query = _dbContext.Cvs.Include(cv => cv.Owner)
            .Where(cv => cv.IsArchived == archived);

        if (ownerUserId.HasValue)
        {
            query = query.Where(cv => cv.OwnerUserId == ownerUserId.Value);
        }

        return query;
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

using System.Text;
using System.Text.RegularExpressions;
using CvManager.Admin.Service;
using CvManager.Common.Exceptions;
using CvManager.Common.Pagination;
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
    private readonly CvStorageOptions _storageOptions;
    private readonly AppSettingsService _appSettingsService;

    public CvService(
        AppDbContext dbContext,
        CvMapper cvMapper,
        CvStorageOptions storageOptions,
        AppSettingsService appSettingsService)
    {
        _dbContext = dbContext;
        _cvMapper = cvMapper;
        _storageOptions = storageOptions;
        _appSettingsService = appSettingsService;
    }

    public PageResponse<CvResponse> ListCvs(
        long requesterUserId,
        bool requesterIsAdmin,
        long? ownerUserId,
        bool archived,
        PageRequest pageRequest)
    {
        var scopedOwnerUserId = requesterIsAdmin ? ownerUserId : requesterUserId;
        var query = FilterCvs(scopedOwnerUserId, archived);
        return PageCvs(query, pageRequest);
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
        bool archived,
        PageRequest? pageRequest = null)
    {
        var scopedOwnerUserId = requesterIsAdmin ? ownerUserId : requesterUserId;

        if (string.IsNullOrWhiteSpace(q))
        {
            return ListCvs(requesterUserId, requesterIsAdmin, scopedOwnerUserId, archived, pageRequest ?? new PageRequest()).Items.ToList();
        }

        var term = q.Trim().ToLower();
        var page = PageCvs(FilterCvs(scopedOwnerUserId, archived)
            .Where(cv => cv.Title.ToLower().Contains(term)
                || cv.Owner.Email.ToLower().Contains(term)
                || cv.Owner.DisplayName.ToLower().Contains(term)
                || cv.UploadedHtmlFilePath.ToLower().Contains(term)), pageRequest ?? new PageRequest());

        return page.Items.ToList();
    }

    public PageResponse<CvResponse> SearchCvsPage(
        string? q,
        long requesterUserId,
        bool requesterIsAdmin,
        long? ownerUserId,
        bool archived,
        PageRequest pageRequest)
    {
        var scopedOwnerUserId = requesterIsAdmin ? ownerUserId : requesterUserId;
        var query = FilterCvs(scopedOwnerUserId, archived);

        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim().ToLower();
            query = query.Where(cv => cv.Title.ToLower().Contains(term)
                || cv.Owner.Email.ToLower().Contains(term)
                || cv.Owner.DisplayName.ToLower().Contains(term)
                || cv.UploadedHtmlFilePath.ToLower().Contains(term));
        }

        return PageCvs(query, pageRequest);
    }

    public CvResponse CreateCv(CvCreateRequest request, long requesterUserId, bool requesterIsAdmin)
    {
        var ownerUserId = requesterIsAdmin
            ? request.OwnerUserId ?? requesterUserId
            : requesterUserId;

        var owner = _dbContext.Users.FirstOrDefault(user => user.Id == ownerUserId)
            ?? throw new NotFoundException("Owner user not found", "USER_NOT_FOUND");

        EnsureCvLimitAllows(owner.Id);

        var cv = new Cv
        {
            Owner = owner,
            OwnerUserId = owner.Id,
            Title = request.Title!,
            UploadedHtmlFilePath = request.UploadedHtmlFilePath!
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
        var suggestions = _dbContext.AiSuggestions.Where(suggestion => suggestion.CvId == id);
        _dbContext.AiSuggestions.RemoveRange(suggestions);
        _dbContext.Cvs.Remove(cv);
        _dbContext.SaveChanges();
    }

    public CvResponse UploadHtmlCv(
        long? ownerUserId,
        string? submittedTitle,
        IFormFile? file,
        long requesterUserId,
        bool requesterIsAdmin)
    {
        var a = submittedTitle;
        var b = file;
        var c = requesterIsAdmin ? ownerUserId ?? requesterUserId : requesterUserId;
        if (b == null || b.Length == 0)
        {
            throw new BadRequestException("HTML file is required", "CV_FILE_REQUIRED");
        }
        var original = b.FileName;
        var contentType = b.ContentType;
        var looksHtml = false;
        if (original != null && original.ToLower().EndsWith(".html"))
        {
            looksHtml = true;
        }
        if (original != null && original.ToLower().EndsWith(".htm"))
        {
            looksHtml = true;
        }
        if (contentType != null && contentType.ToLower().Contains("html"))
        {
            looksHtml = true;
        }
        if (!looksHtml)
        {
            throw new BadRequestException("Only HTML files are accepted", "CV_FILE_TYPE");
        }
        var owner = _dbContext.Users.FirstOrDefault(user => user.Id == c)
            ?? throw new NotFoundException("Owner user not found", "USER_NOT_FOUND");
        EnsureCvLimitAllows(owner.Id);
        try
        {
            byte[] rawBytes;
            using (var memoryStream = new MemoryStream())
            {
                b.CopyTo(memoryStream);
                rawBytes = memoryStream.ToArray();
            }
            var html = Encoding.UTF8.GetString(rawBytes);
            var title = a;
            if (string.IsNullOrWhiteSpace(title))
            {
                var lower = html.ToLower();
                var start = lower.IndexOf("<title>", StringComparison.Ordinal);
                var end = lower.IndexOf("</title>", StringComparison.Ordinal);
                if (start >= 0 && end > start)
                {
                    title = html.Substring(start + 7, end - (start + 7)).Trim();
                }
                if (string.IsNullOrWhiteSpace(title))
                {
                    title = original;
                }
                if (string.IsNullOrWhiteSpace(title))
                {
                    title = "Uploaded CV";
                }
            }
            var cleaned = original ?? "cv.html";
            cleaned = cleaned.Replace("\\", "/");
            var slash = cleaned.LastIndexOf('/');
            if (slash >= 0)
            {
                cleaned = cleaned.Substring(slash + 1);
            }
            cleaned = Regex.Replace(cleaned, "[^a-zA-Z0-9._-]", "_");
            if (string.IsNullOrWhiteSpace(cleaned))
            {
                cleaned = "cv.html";
            }
            var stamp = DateTime.Now
                .ToString("yyyy-MM-ddTHH:mm:ss.fffffff")
                .Replace(":", "")
                .Replace(".", "")
                .Replace("-", "")
                .Replace("T", "-");
            var dir = _storageOptions.UploadDir;
            Directory.CreateDirectory(dir);
            var target = Path.Combine(dir, c + "-" + stamp + "-" + cleaned);
            File.WriteAllText(target, html, new UTF8Encoding(false));
            var cv = new Cv
            {
                Owner = owner,
                OwnerUserId = owner.Id,
                Title = title!,
                UploadedHtmlFilePath = target.Replace("\\", "/")
            };
            _dbContext.Cvs.Add(cv);
            _dbContext.SaveChanges();
            return _cvMapper.ToResponse(cv);
        }
        catch (IOException)
        {
            throw new BadRequestException("Could not save uploaded CV", "CV_UPLOAD_FAILED");
        }
    }

    public string GetUploadedHtml(long id, long requesterUserId, bool requesterIsAdmin)
    {
        var cv = FindAccessibleCv(id, requesterUserId, requesterIsAdmin);
        if (!IsWithinUploadDir(cv.UploadedHtmlFilePath))
        {
            // The stored path escapes the configured upload directory; treat it as
            // missing rather than reading an arbitrary file from the host.
            throw new NotFoundException("Uploaded CV file not found", "CV_FILE_NOT_FOUND");
        }
        try
        {
            return File.ReadAllText(cv.UploadedHtmlFilePath, Encoding.UTF8);
        }
        catch (IOException)
        {
            throw new NotFoundException("Uploaded CV file not found", "CV_FILE_NOT_FOUND");
        }
    }

    private bool IsWithinUploadDir(string path)
    {
        if (string.IsNullOrWhiteSpace(path))
        {
            return false;
        }

        var root = Path.GetFullPath(_storageOptions.UploadDir);
        var full = Path.GetFullPath(path);
        var relative = Path.GetRelativePath(root, full);
        return relative != ".."
            && !relative.StartsWith(".." + Path.DirectorySeparatorChar, StringComparison.Ordinal)
            && !Path.IsPathRooted(relative);
    }

    public string BuildLegacyPreview(string? input)
    {
        var value = input ?? "";
        var normalized = NormalizeLegacyText(value);
        var withoutHeader = RemoveLegacyHeader(normalized);
        var name = GuessLegacyName(withoutHeader);
        var body = ConvertLegacyLines(withoutHeader);
        return "<html><body><h1>" + name + "</h1><div>" + body + "</div></body></html>";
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

    private PageResponse<CvResponse> PageCvs(IQueryable<Cv> query, PageRequest pageRequest)
    {
        var normalized = pageRequest.Normalize("updatedAt", "desc");
        var totalItems = query.LongCount();
        var cvs = ApplyCvSorting(query, normalized)
            .Skip((normalized.Page - 1) * normalized.Size)
            .Take(normalized.Size)
            .ToList();

        return new PageResponse<CvResponse>(
            cvs.Select(_cvMapper.ToResponse).ToList(),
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

    private void EnsureCvLimitAllows(long ownerUserId)
    {
        var maxCvsPerUser = _appSettingsService.GetMaxCvsPerUser();
        var currentCount = _dbContext.Cvs.Count(cv => cv.OwnerUserId == ownerUserId);

        if (currentCount >= maxCvsPerUser)
        {
            throw new BadRequestException("Maximum number of CVs per user reached", "CV_LIMIT_REACHED");
        }
    }

    private static string NormalizeLegacyText(string value)
    {
        return value.Replace("\r\n", "\n").Replace("\r", "\n").Trim();
    }

    private static string RemoveLegacyHeader(string value)
    {
        if (value.StartsWith("CV:"))
        {
            return value.Substring(3).Trim();
        }
        return value;
    }

    private static string GuessLegacyName(string value)
    {
        var lines = value.Split('\n');
        if (lines.Length > 0 && !string.IsNullOrWhiteSpace(lines[0]))
        {
            return lines[0].Trim();
        }
        return "Legacy CV";
    }

    private static string ConvertLegacyLines(string value)
    {
        return value.Replace("\n", "<br>");
    }
}

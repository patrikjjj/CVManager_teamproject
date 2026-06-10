using System.Text;
using System.Text.RegularExpressions;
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
    private readonly CvStorageOptions _storageOptions;
    private readonly ICurrentUserAccessor _currentUserService;

    public CvService(
        AppDbContext dbContext,
        CvMapper cvMapper,
        CvStorageOptions storageOptions,
        ICurrentUserAccessor currentUserService)
    {
        _dbContext = dbContext;
        _cvMapper = cvMapper;
        _storageOptions = storageOptions;
        _currentUserService = currentUserService;
    }

    public List<CvResponse> ListCvs()
    {
        var currentUser = _currentUserService.GetRequiredUser();
        var cvs = AccessibleCvs(currentUser)
            .OrderByDescending(cv => cv.UpdatedAt)
            .ToList();
        return cvs.Select(_cvMapper.ToResponse).ToList();
    }

    public CvResponse GetCv(long id)
    {
        return _cvMapper.ToResponse(FindCv(id));
    }

    public List<CvResponse> SearchCvs(string? q)
    {
        if (string.IsNullOrWhiteSpace(q))
        {
            return ListCvs();
        }

        var currentUser = _currentUserService.GetRequiredUser();
        var query = q.Trim().ToLower();

        var cvs = AccessibleCvs(currentUser)
            .Where(cv => cv.Title.ToLower().Contains(query)
                || cv.Owner.Email.ToLower().Contains(query)
                || cv.UploadedHtmlFilePath.ToLower().Contains(query))
            .OrderByDescending(cv => cv.UpdatedAt)
            .ToList();
        return cvs.Select(_cvMapper.ToResponse).ToList();
    }

    public CvResponse CreateCv(CvCreateRequest request)
    {
        var currentUser = _currentUserService.GetRequiredUser();
        if (request.OwnerUserId == null)
        {
            throw new BadRequestException("Owner user is required", "OWNER_REQUIRED");
        }

        EnsureOwnerAllowed(currentUser, request.OwnerUserId.Value);

        var owner = _dbContext.Users.FirstOrDefault(user => user.Id == request.OwnerUserId.Value)
            ?? throw new NotFoundException("Owner user not found", "USER_NOT_FOUND");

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

    public CvResponse UpdateCv(long id, CvUpdateRequest request)
    {
        var cv = FindCv(id);
        cv.Title = request.Title!;
        _dbContext.SaveChanges();
        return _cvMapper.ToResponse(cv);
    }

    public CvResponse UploadHtmlCv(long? ownerUserId, string? submittedTitle, IFormFile? file)
    {
        var currentUser = _currentUserService.GetRequiredUser();
        var a = submittedTitle;
        var b = file;
        var c = ownerUserId;
        if (c == null)
        {
            throw new BadRequestException("Owner user is required", "OWNER_REQUIRED");
        }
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
        EnsureOwnerAllowed(currentUser, c.Value);
        var owner = _dbContext.Users.FirstOrDefault(user => user.Id == c.Value)
            ?? throw new NotFoundException("Owner user not found", "USER_NOT_FOUND");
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
            var target = Path.Combine(dir, c.Value + "-" + stamp + "-" + cleaned);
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

    public string GetUploadedHtml(long id)
    {
        return ReadUploadedHtml(FindCv(id));
    }

    // Reads the stored HTML for an already-resolved (and authorized) CV,
    // avoiding a second ownership lookup when the caller already holds the entity.
    public string ReadUploadedHtml(Cv cv)
    {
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
        var currentUser = _currentUserService.GetRequiredUser();
        return AccessibleCvs(currentUser).FirstOrDefault(cv => cv.Id == id)
            ?? throw new NotFoundException("CV not found", "CV_NOT_FOUND");
    }

    private IQueryable<Cv> AccessibleCvs(CurrentUser currentUser)
    {
        var query = _dbContext.Cvs.Include(cv => cv.Owner);
        if (currentUser.Admin)
        {
            return query;
        }

        return query.Where(cv => cv.OwnerUserId == currentUser.Id);
    }

    private static void EnsureOwnerAllowed(CurrentUser currentUser, long ownerUserId)
    {
        if (!currentUser.Admin && ownerUserId != currentUser.Id)
        {
            throw new NotFoundException("Owner user not found", "USER_NOT_FOUND");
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

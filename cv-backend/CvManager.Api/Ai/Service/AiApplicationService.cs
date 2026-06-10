using CvManager.Ai.Dto;
using CvManager.Ai.Model;
using CvManager.Admin.Service;
using CvManager.Common.Exceptions;
using CvManager.Cvs.Service;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Ai.Service;

public class AiApplicationService
{
    private readonly CvService _cvService;
    private readonly IAiService _aiService;
    private readonly AppDbContext _dbContext;
    private readonly AppSettingsService _appSettingsService;

    public AiApplicationService(
        CvService cvService,
        IAiService aiService,
        AppDbContext dbContext,
        AppSettingsService appSettingsService)
    {
        _cvService = cvService;
        _aiService = aiService;
        _dbContext = dbContext;
        _appSettingsService = appSettingsService;
    }

    public AiSuggestionResponse ImproveSummary(long cvId, long requesterUserId, bool requesterIsAdmin)
    {
        if (!_appSettingsService.IsAiEnabled())
        {
            throw new BadRequestException("AI actions are disabled", "AI_DISABLED");
        }

        var cvResponse = _cvService.GetCv(cvId, requesterUserId, requesterIsAdmin);
        var cv = _cvService.FindCv(cvResponse.Id);
        var source = _cvService.GetUploadedHtml(cvId, requesterUserId, requesterIsAdmin);
        var suggestedText = _aiService.Suggest(AiActionType.IMPROVE_SUMMARY, source);

        var suggestion = new AiSuggestion
        {
            Cv = cv,
            CvId = cv.Id,
            ActionType = AiActionType.IMPROVE_SUMMARY,
            OriginalText = source,
            SuggestedText = suggestedText,
            Status = "PENDING"
        };

        _dbContext.AiSuggestions.Add(suggestion);
        _dbContext.SaveChanges();
        return ToResponse(suggestion);
    }

    public List<AiSuggestionResponse> ListSuggestions(long cvId, long requesterUserId, bool requesterIsAdmin)
    {
        _cvService.GetCv(cvId, requesterUserId, requesterIsAdmin);

        return _dbContext.AiSuggestions.AsNoTracking()
            .Where(suggestion => suggestion.CvId == cvId)
            .OrderByDescending(suggestion => suggestion.CreatedAt)
            .AsEnumerable()
            .Select(ToResponse)
            .ToList();
    }

    private static AiSuggestionResponse ToResponse(AiSuggestion suggestion)
    {
        return new AiSuggestionResponse(
            suggestion.Id,
            suggestion.CvId,
            suggestion.ActionType,
            suggestion.OriginalText,
            suggestion.SuggestedText,
            suggestion.Status,
            suggestion.CreatedAt);
    }
}

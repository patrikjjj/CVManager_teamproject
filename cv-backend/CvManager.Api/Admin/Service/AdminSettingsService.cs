using CvManager.Admin.Dto;
using CvManager.Admin.Model;
using CvManager.Common.Exceptions;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Admin.Service;

public class AdminSettingsService
{
    private readonly AppDbContext _dbContext;

    public AdminSettingsService(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public List<AppSettingResponse> ListSettings()
    {
        return _dbContext.AppSettings.AsNoTracking()
            .OrderBy(setting => setting.Key)
            .AsEnumerable()
            .Select(ToResponse)
            .ToList();
    }

    public AppSettingResponse UpdateSetting(string key, AppSettingUpdateRequest request)
    {
        var setting = _dbContext.AppSettings.FirstOrDefault(s => s.Key == key)
            ?? throw new NotFoundException("Setting not found", "SETTING_NOT_FOUND");

        setting.Value = request.Value!;
        _dbContext.SaveChanges();
        return ToResponse(setting);
    }

    private static AppSettingResponse ToResponse(AppSetting setting)
    {
        return new AppSettingResponse(setting.Key, setting.Value, setting.Description);
    }
}

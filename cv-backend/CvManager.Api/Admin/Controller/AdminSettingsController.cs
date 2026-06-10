using CvManager.Admin.Dto;
using CvManager.Admin.Service;
using CvManager.Common.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Admin.Controller;

[ApiController]
[Route("api/admin/settings")]
[Authorize(Roles = AppRoles.Admin)]
public class AdminSettingsController : ControllerBase
{
    private readonly AppSettingsService _appSettingsService;

    public AdminSettingsController(AppSettingsService appSettingsService)
    {
        _appSettingsService = appSettingsService;
    }

    [HttpGet]
    public List<AppSettingResponse> ListSettings()
    {
        return _appSettingsService.ListSettings();
    }

    [HttpPut("{key}")]
    public AppSettingResponse UpdateSetting(string key, [FromBody] AppSettingUpdateRequest request)
    {
        return _appSettingsService.UpdateSetting(key, request);
    }
}

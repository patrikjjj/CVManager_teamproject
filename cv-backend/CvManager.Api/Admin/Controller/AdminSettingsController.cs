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
    private readonly AdminSettingsService _adminSettingsService;

    public AdminSettingsController(AdminSettingsService adminSettingsService)
    {
        _adminSettingsService = adminSettingsService;
    }

    [HttpGet]
    public List<AppSettingResponse> ListSettings()
    {
        return _adminSettingsService.ListSettings();
    }

    [HttpPut("{key}")]
    public AppSettingResponse UpdateSetting(string key, [FromBody] AppSettingUpdateRequest request)
    {
        return _adminSettingsService.UpdateSetting(key, request);
    }
}

using CvManager.Admin.Dto;
using CvManager.Admin.Service;
using Microsoft.AspNetCore.Mvc;
using CvManager.Common.Security;
using Microsoft.AspNetCore.Authorization;

namespace CvManager.Admin.Controller;

//[Authorize(Roles = AppRoles.Admin)]
[ApiController]
[Route("api/admin/settings")]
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

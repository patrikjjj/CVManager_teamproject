using CvManager.Admin.Dto;
using CvManager.Admin.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CvManager.Admin.Controller;

[ApiController]
[Route("api/settings")]
public class AppSettingsController : ControllerBase
{
    private readonly AppSettingsService _appSettingsService;

    public AppSettingsController(AppSettingsService appSettingsService)
    {
        _appSettingsService = appSettingsService;
    }

    [HttpGet]
    [AllowAnonymous]
    public RuntimeSettingsResponse GetRuntimeSettings()
    {
        return _appSettingsService.GetRuntimeSettings();
    }
}

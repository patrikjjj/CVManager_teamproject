using Microsoft.AspNetCore.Mvc;

namespace CvManager.Common.Health;

[ApiController]
[Route("api/health")]
public class HealthController : ControllerBase
{
    [HttpGet]
    public object Health()
    {
        return new
        {
            status = "UP",
            service = "cv-manager-backend",
            timestamp = DateTime.UtcNow
        };
    }
}

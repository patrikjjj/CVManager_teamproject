using System.Text.Json;
using System.Text.Json.Serialization;
using CvManager.Admin.Service;
using CvManager.Ai;
using CvManager.Ai.Service;
using CvManager.Auth.Service;
using CvManager.Common.Exceptions;
using CvManager.Common.Security;
using CvManager.Common.Validation;
using CvManager.Cvs.Mapper;
using CvManager.Cvs.Service;
using CvManager.Data;
using CvManager.Users.Model;
using CvManager.Users.Service;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

// The original schema uses "timestamp without time zone" columns; keep Npgsql lenient about DateTime kinds.
AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);

// Load KEY=VALUE pairs from a repo .env (walking up from the working directory) into environment
// variables, so a local `dotnet run` picks up settings like Ai__ApiKey without extra tooling.
// Existing real environment variables always win.
LoadDotEnvFile();

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? "Host=localhost;Port=5432;Database=cvmanager;Username=cvmanager;Password=cvmanager";

builder.Services.AddDbContext<AppDbContext>(options => options
    .UseLazyLoadingProxies()
    .UseNpgsql(connectionString));

// Configuration block bound from the App settings (app.cv).
builder.Services.Configure<CvStorageOptions>(builder.Configuration.GetSection(CvStorageOptions.SectionName));
builder.Services.AddSingleton(sp => sp.GetRequiredService<IOptions<CvStorageOptions>>().Value);

// AI provider configuration (Ai__ApiKey / Ai__BaseUrl / Ai__Model from env or appsettings).
builder.Services.Configure<AiOptions>(builder.Configuration.GetSection(AiOptions.SectionName));
var aiOptions = builder.Configuration.GetSection(AiOptions.SectionName).Get<AiOptions>() ?? new AiOptions();
builder.Services.AddSingleton(sp => sp.GetRequiredService<IOptions<AiOptions>>().Value);

// Application services.
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<UserService>();
builder.Services.AddScoped<CvMapper>();
builder.Services.AddScoped<CvService>();
builder.Services.AddScoped<AiApplicationService>();
builder.Services.AddScoped<AppSettingsService>();
builder.Services.AddScoped<TokenUsageService>();
builder.Services.AddScoped<AdminAccessService>();
builder.Services.AddScoped<ICurrentUserAccessor, CurrentUserService>();
builder.Services.AddScoped<IPasswordHasher<UserAccount>, PasswordHasher<UserAccount>>();
// Use the real OpenAI-compatible provider when a key is configured; otherwise fall back to
// the mock so the feature stays demoable without credentials.
if (aiOptions.IsConfigured)
{
    builder.Services.AddHttpClient<IAiService, OpenAiCompatibleAiService>((sp, client) =>
    {
        var options = sp.GetRequiredService<AiOptions>();
        client.BaseAddress = new Uri(options.BaseUrl);
        client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", options.ApiKey);
        client.Timeout = TimeSpan.FromSeconds(60);
    });
}
else
{
    builder.Services.AddSingleton<IAiService, MockAiService>();
}
builder.Services.AddHttpContextAccessor();

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "cv-manager-session";
        // Not readable from JavaScript: keeps the session out of reach of XSS.
        options.Cookie.HttpOnly = true;
        // Lax is the CSRF mitigation: the cookie is withheld from cross-site
        // requests, so we do not need a separate anti-forgery token here.
        options.Cookie.SameSite = SameSiteMode.Lax;
        // Marks the cookie Secure whenever the request is HTTPS (prod) while still
        // allowing plain-HTTP localhost during development.
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        // Active users get their 8h window refreshed instead of a hard cut-off.
        options.SlidingExpiration = true;
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });
builder.Services.AddAuthorization();

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

// Keep middleware-produced JSON (error responses) consistent with controller output.
builder.Services.Configure<Microsoft.AspNetCore.Http.Json.JsonOptions>(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

// Equivalent of GlobalExceptionHandler.handleValidation.
builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.InvalidModelStateResponseFactory = ValidationErrorResponseFactory.Create;
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("frontend", policy => policy
        .WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
        .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
        .AllowAnyHeader()
        .AllowCredentials()
        .WithExposedHeaders("Content-Type"));
});

var app = builder.Build();

// Apply the embedded V*.sql migrations on startup.
using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    SqlMigrator.Migrate(dbContext, logger);
}

app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseCors("frontend");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

// One-line diagnostic so it is obvious at startup whether a real AI key was picked up.
app.Logger.LogInformation(
    "AI provider: {Mode} (model {Model})",
    aiOptions.IsConfigured ? "OpenAI-compatible" : "mock",
    aiOptions.Model);

app.Run();

static void LoadDotEnvFile()
{
    var directory = new DirectoryInfo(Directory.GetCurrentDirectory());
    while (directory != null)
    {
        var candidate = Path.Combine(directory.FullName, ".env");
        if (File.Exists(candidate))
        {
            foreach (var rawLine in File.ReadAllLines(candidate))
            {
                var line = rawLine.Trim();
                if (line.Length == 0 || line.StartsWith('#'))
                {
                    continue;
                }

                var separator = line.IndexOf('=');
                if (separator <= 0)
                {
                    continue;
                }

                var key = line[..separator].Trim();
                var value = line[(separator + 1)..].Trim().Trim('"', '\'');

                // Real environment variables take precedence over the .env file.
                if (Environment.GetEnvironmentVariable(key) == null)
                {
                    Environment.SetEnvironmentVariable(key, value);
                }
            }

            return;
        }

        directory = directory.Parent;
    }
}

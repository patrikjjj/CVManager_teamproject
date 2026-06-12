using CvManager.Admin.Dto;
using CvManager.Admin.Model;
using CvManager.Common.Exceptions;
using CvManager.Data;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Admin.Service;

public class AppSettingsService
{
    private const string TextType = "text";
    private const string BooleanType = "boolean";
    private const string IntegerType = "integer";

    private static readonly AppSettingDefinition[] Definitions =
    [
        new(
            AppSettingKeys.ApplicationDisplayName,
            "App display name",
            "The name shown in the application shell.",
            TextType,
            "CV Manager",
            MaxLength: 80),
        new(
            AppSettingKeys.AiEnabled,
            "AI enabled",
            "Controls whether users can run AI suggestion actions.",
            BooleanType,
            "true"),
        new(
            AppSettingKeys.CvMaxPerUser,
            "Max CVs per user",
            "Maximum number of CVs each user can keep.",
            IntegerType,
            "5",
            MinValue: 1,
            MaxValue: 100),
        new(
            AppSettingKeys.AiTokenTrackingEnabled,
            "AI token tracking",
            "Records the tokens each AI call consumes and enforces the limits below.",
            BooleanType,
            "true"),
        new(
            AppSettingKeys.AiTokenLimitMode,
            "AI limit mode",
            "What happens when a limit is reached: 'hard' rejects the call, 'soft' allows it but flags it.",
            TextType,
            AiTokenLimitModes.Soft,
            AllowedValues: [AiTokenLimitModes.Hard, AiTokenLimitModes.Soft]),
        new(
            AppSettingKeys.AiTokenLimitPeriod,
            "AI limit period",
            "The window over which token usage is measured before it resets: 'daily' or 'monthly'.",
            TextType,
            AiTokenLimitPeriods.Monthly,
            AllowedValues: [AiTokenLimitPeriods.Daily, AiTokenLimitPeriods.Monthly]),
        new(
            AppSettingKeys.AiTokenLimitPerUser,
            "AI token limit per user",
            "Maximum tokens a single user may consume per period. 0 means no per-user limit.",
            IntegerType,
            "0",
            MinValue: 0,
            MaxValue: 1_000_000_000),
        new(
            AppSettingKeys.AiTokenLimitGlobal,
            "AI token limit (global)",
            "Maximum tokens all users combined may consume per period. 0 means no global limit.",
            IntegerType,
            "0",
            MinValue: 0,
            MaxValue: 1_000_000_000)
    ];

    private static readonly Dictionary<string, AppSettingDefinition> DefinitionsByKey =
        Definitions.ToDictionary(definition => definition.Key, StringComparer.Ordinal);

    private readonly AppDbContext _dbContext;

    public AppSettingsService(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public List<AppSettingResponse> ListSettings()
    {
        return Definitions
            .Select(definition => ToResponse(definition, GetValue(definition)))
            .ToList();
    }

    public AppSettingResponse UpdateSetting(string key, AppSettingUpdateRequest request)
    {
        var definition = FindDefinition(key);
        var normalizedValue = NormalizeValue(definition, request.Value);
        var setting = _dbContext.AppSettings.FirstOrDefault(s => s.Key == definition.Key);

        if (setting == null)
        {
            setting = new AppSetting
            {
                Key = definition.Key,
                Description = definition.Description
            };
            _dbContext.AppSettings.Add(setting);
        }

        setting.Value = normalizedValue;
        setting.Description = definition.Description;
        _dbContext.SaveChanges();
        return ToResponse(definition, setting.Value);
    }

    public RuntimeSettingsResponse GetRuntimeSettings()
    {
        return new RuntimeSettingsResponse(
            GetApplicationDisplayName(),
            IsAiEnabled(),
            GetMaxCvsPerUser());
    }

    public string GetApplicationDisplayName()
    {
        return GetValue(FindDefinition(AppSettingKeys.ApplicationDisplayName));
    }

    public bool IsAiEnabled()
    {
        return bool.Parse(GetValue(FindDefinition(AppSettingKeys.AiEnabled)));
    }

    public int GetMaxCvsPerUser()
    {
        return int.Parse(GetValue(FindDefinition(AppSettingKeys.CvMaxPerUser)));
    }

    public bool IsAiTokenTrackingEnabled()
    {
        return bool.Parse(GetValue(FindDefinition(AppSettingKeys.AiTokenTrackingEnabled)));
    }

    public string GetAiTokenLimitMode()
    {
        return GetValue(FindDefinition(AppSettingKeys.AiTokenLimitMode));
    }

    public string GetAiTokenLimitPeriod()
    {
        return GetValue(FindDefinition(AppSettingKeys.AiTokenLimitPeriod));
    }

    public int GetAiTokenLimitPerUser()
    {
        return int.Parse(GetValue(FindDefinition(AppSettingKeys.AiTokenLimitPerUser)));
    }

    public int GetAiTokenLimitGlobal()
    {
        return int.Parse(GetValue(FindDefinition(AppSettingKeys.AiTokenLimitGlobal)));
    }

    private static AppSettingDefinition FindDefinition(string key)
    {
        return DefinitionsByKey.TryGetValue(key, out var definition)
            ? definition
            : throw new NotFoundException("Setting not found", "SETTING_NOT_FOUND");
    }

    private string GetValue(AppSettingDefinition definition)
    {
        var value = _dbContext.AppSettings.AsNoTracking()
            .Where(setting => setting.Key == definition.Key)
            .Select(setting => setting.Value)
            .FirstOrDefault();

        if (value == null)
        {
            return definition.DefaultValue;
        }

        try
        {
            return NormalizeValue(definition, value);
        }
        catch (BadRequestException)
        {
            return definition.DefaultValue;
        }
    }

    private static string NormalizeValue(AppSettingDefinition definition, string? rawValue)
    {
        var value = rawValue?.Trim() ?? string.Empty;

        return definition.ValueType switch
        {
            BooleanType => NormalizeBoolean(definition, value),
            IntegerType => NormalizeInteger(definition, value),
            _ => NormalizeText(definition, value),
        };
    }

    private static string NormalizeBoolean(AppSettingDefinition definition, string value)
    {
        if (bool.TryParse(value, out var booleanValue))
        {
            return booleanValue ? "true" : "false";
        }

        throw InvalidSettingValue(definition);
    }

    private static string NormalizeInteger(AppSettingDefinition definition, string value)
    {
        if (!int.TryParse(value, out var integerValue))
        {
            throw InvalidSettingValue(definition);
        }

        if (definition.MinValue.HasValue && integerValue < definition.MinValue.Value)
        {
            throw InvalidSettingValue(definition);
        }

        if (definition.MaxValue.HasValue && integerValue > definition.MaxValue.Value)
        {
            throw InvalidSettingValue(definition);
        }

        return integerValue.ToString();
    }

    private static string NormalizeText(AppSettingDefinition definition, string value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw InvalidSettingValue(definition);
        }

        if (definition.MaxLength.HasValue && value.Length > definition.MaxLength.Value)
        {
            throw InvalidSettingValue(definition);
        }

        // For enum-style settings, accept only the allowed values (case-insensitively) and
        // store the canonical spelling so callers can compare with ordinal equality.
        if (definition.AllowedValues != null)
        {
            var canonical = definition.AllowedValues
                .FirstOrDefault(allowed => string.Equals(allowed, value, StringComparison.OrdinalIgnoreCase));
            return canonical ?? throw InvalidSettingValue(definition);
        }

        return value;
    }

    private static BadRequestException InvalidSettingValue(AppSettingDefinition definition)
    {
        return new BadRequestException($"Invalid value for {definition.DisplayName}", "SETTING_INVALID");
    }

    private static AppSettingResponse ToResponse(AppSettingDefinition definition, string value)
    {
        return new AppSettingResponse(
            definition.Key,
            value,
            definition.DisplayName,
            definition.ValueType,
            definition.Description);
    }

    private sealed record AppSettingDefinition(
        string Key,
        string DisplayName,
        string Description,
        string ValueType,
        string DefaultValue,
        int? MaxLength = null,
        int? MinValue = null,
        int? MaxValue = null,
        string[]? AllowedValues = null);
}

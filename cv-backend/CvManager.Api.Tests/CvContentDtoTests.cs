using System.Reflection;
using System.Text.Json;
using CvManager.Common.Validation;
using CvManager.Cvs.Dto;
using Xunit;

namespace CvManager.Api.Tests;

public class CvContentDtoTests
{
    [Fact]
    public void PersonalDetailsRequiresAllBasicFields()
    {
        var constructor = typeof(PersonalDetails).GetConstructors().Single();
        var phone = constructor.GetParameters().Single(parameter =>
            string.Equals(parameter.Name, nameof(PersonalDetails.Phone), StringComparison.OrdinalIgnoreCase));
        var location = constructor.GetParameters().Single(parameter =>
            string.Equals(parameter.Name, nameof(PersonalDetails.Location), StringComparison.OrdinalIgnoreCase));

        Assert.NotEmpty(phone.GetCustomAttributes<NotBlankAttribute>());
        Assert.NotEmpty(location.GetCustomAttributes<NotBlankAttribute>());
    }

    [Fact]
    public void EducationYearsDeserializeFromNumbersOrPresent()
    {
        var content = JsonSerializer.Deserialize<CvContent>(
            """
            {
              "education": [
                { "institution": "University", "degree": "Bachelor", "field": "Computer Science", "startYear": 2020, "endYear": "Present" }
              ]
            }
            """,
            new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });

        var education = Assert.Single(content?.Education ?? new List<EducationEntry>());
        Assert.Equal("2020", education.StartYear);
        Assert.Equal("Present", education.EndYear);
    }

}

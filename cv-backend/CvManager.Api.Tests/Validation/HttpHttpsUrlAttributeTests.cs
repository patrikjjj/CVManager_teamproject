using CvManager.Common.Validation;
using Xunit;

namespace CvManager.Api.Tests.Validation;

public class HttpHttpsUrlAttributeTests
{
    private readonly HttpHttpsUrlAttribute _attribute = new();

    [Theory]
    [InlineData("https://example.com", true)]
    [InlineData("http://example.com/path?q=1", true)]
    [InlineData("javascript:alert(1)", false)]
    [InlineData("ftp://example.com", false)]
    [InlineData("not a url", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void IsValid_AllowsOnlyHttpAndHttpsUrls(string? value, bool expected)
    {
        Assert.Equal(expected, _attribute.IsValid(value));
    }
}
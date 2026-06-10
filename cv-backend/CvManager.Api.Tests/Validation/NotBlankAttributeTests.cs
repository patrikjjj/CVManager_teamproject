using CvManager.Common.Validation;
using Xunit;

namespace CvManager.Api.Tests.Validation;

public class NotBlankAttributeTests
{
    private readonly NotBlankAttribute _attribute = new();

    [Theory]
    [InlineData(null, false)]      // null is blank
    [InlineData("", false)]        // empty string is blank
    [InlineData("   ", false)]     // whitespace-only is blank
    [InlineData("\t\n", false)]    // tabs/newlines are blank
    [InlineData("hello", true)]    // non-empty text is valid
    [InlineData(" x ", true)]      // text with surrounding space is valid
    public void IsValid_ForStringInput_MatchesBlankRules(string? value, bool expected)
    {
        Assert.Equal(expected, _attribute.IsValid(value));
    }

    [Fact]
    public void IsValid_ForNonStringValue_IsValid()
    {
        // Non-string values are not subject to the blank check.
        Assert.True(_attribute.IsValid(123));
    }
}

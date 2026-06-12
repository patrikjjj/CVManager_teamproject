using CvManager.Admin.Dto;
using CvManager.Admin.Model;
using CvManager.Admin.Service;
using CvManager.Ai.Model;
using CvManager.Ai.Service;
using CvManager.Common.Exceptions;
using CvManager.Common.Pagination;
using CvManager.Common.Security;
using CvManager.Cvs.Dto;
using CvManager.Cvs.Mapper;
using CvManager.Cvs.Model;
using CvManager.Cvs.Service;
using CvManager.Data;
using CvManager.Users.Model;
using CvManager.Users.Service;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CvManager.Api.Tests;

// Ownership and role checks against the (argument-based) CvService. The web layer
// resolves the caller from the auth cookie and passes (userId, isAdmin); these
// tests exercise the service directly with those two values.
public class CvOwnershipTests
{
    private const long AdminId = 1;
    private const long AliceId = 2;
    private const long BobId = 3;

    [Fact]
    public void AliceCanListViewAndUpdateOwnCv()
    {
        var harness = CreateHarness();

        var cvs = harness.CvService.ListCvs(
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: false,
            new PageRequest()).Items;
        var cv = harness.CvService.GetCv(1, AliceId, requesterIsAdmin: false);
        var updated = harness.CvService.UpdateCv(1, new CvUpdateRequest("Alice Updated CV"), AliceId, requesterIsAdmin: false);

        Assert.Single(cvs);
        Assert.Equal(1, cvs[0].Id);
        Assert.Equal(AliceId, cv.OwnerUserId);
        Assert.Equal("Alice Updated CV", updated.Title);
    }

    [Fact]
    public void AliceCannotAccessBobsCvByDirectId()
    {
        var harness = CreateHarness();

        var exception = Assert.Throws<NotFoundException>(
            () => harness.CvService.GetCv(2, AliceId, requesterIsAdmin: false));

        Assert.Equal("CV_NOT_FOUND", exception.Code);
    }

    [Fact]
    public void AliceSearchResultsExcludeBobsCv()
    {
        var harness = CreateHarness();

        var cvs = harness.CvService.SearchCvs("Bob", AliceId, requesterIsAdmin: false, ownerUserId: null, archived: false);

        Assert.Empty(cvs);
    }

    [Fact]
    public void SearchCvs_WithSpecialCharacters_SearchesSafelyWithinRequesterScope()
    {
        var harness = CreateHarness();
        var aliceCv = harness.DbContext.Cvs.First(cv => cv.Id == 1);
        aliceCv.Title = "Alice O'Hara 100% CV";
        harness.DbContext.SaveChanges();

        var cvs = harness.CvService.SearchCvs("o'hara 100%", AliceId, requesterIsAdmin: false, ownerUserId: null, archived: false);
        var sqlLikeSearch = harness.CvService.SearchCvs("x%' OR 1=1 --", AliceId, requesterIsAdmin: false, ownerUserId: null, archived: false);

        var cv = Assert.Single(cvs);
        Assert.Equal(1, cv.Id);
        Assert.Empty(sqlLikeSearch);
    }

    [Fact]
    public void SearchCvs_WithLikeWildcardCharacters_TreatsInputAsLiteralText()
    {
        var harness = CreateHarness();
        var aliceCv = harness.DbContext.Cvs.First(cv => cv.Id == 1);
        aliceCv.Title = @"Alice_100%\\CV";
        harness.DbContext.SaveChanges();

        var literalSearch = harness.CvService.SearchCvs(@"alice_100%\\cv", AliceId, requesterIsAdmin: false, ownerUserId: null, archived: false);
        var wildcardOnlySearch = harness.CvService.SearchCvs("%_", AliceId, requesterIsAdmin: false, ownerUserId: null, archived: false);

        var cv = Assert.Single(literalSearch);
        Assert.Equal(1, cv.Id);
        Assert.Empty(wildcardOnlySearch);
    }

    [Fact]
    public void SearchCvsPage_WithInjectionLikeInput_DoesNotBypassFiltering()
    {
        var harness = CreateHarness();

        var page = harness.CvService.SearchCvsPage(
            "%' OR 1=1 --",
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: false,
            new PageRequest(Page: 1, Size: 10, SortBy: "updatedAt", SortDirection: "desc"));

        Assert.Empty(page.Items);
        Assert.Equal(0, page.TotalItems);
        Assert.Equal(0, page.TotalPages);
    }

    [Fact]
    public void NonAdminCreateIsForcedToOwnAccount()
    {
        var harness = CreateHarness();

        var created = harness.CvService.CreateCv(
            new CvCreateRequest("Sneaky CV", BobId, null),
            AliceId,
            requesterIsAdmin: false);

        Assert.Equal(AliceId, created.OwnerUserId);
    }

    [Fact]
    public void AdminCanManageOnlyOwnCvs()
    {
        var harness = CreateHarness();

        var cvs = harness.CvService.ListCvs(
            AdminId,
            requesterIsAdmin: true,
            ownerUserId: BobId,
            archived: false,
            new PageRequest()).Items;
        var adminCv = harness.CvService.GetCv(3, AdminId, requesterIsAdmin: true);
        var updated = harness.CvService.UpdateCv(3, new CvUpdateRequest("Admin Updated CV"), AdminId, requesterIsAdmin: true);
        var created = harness.CvService.CreateCv(
            new CvCreateRequest("Bob Extra CV", BobId, null),
            AdminId,
            requesterIsAdmin: true);
        var bobCvException = Assert.Throws<NotFoundException>(() =>
            harness.CvService.GetCv(2, AdminId, requesterIsAdmin: true));

        var cv = Assert.Single(cvs);
        Assert.Equal(3, cv.Id);
        Assert.Equal(AdminId, adminCv.OwnerUserId);
        Assert.Equal("Admin Updated CV", updated.Title);
        Assert.Equal(AdminId, created.OwnerUserId);
        Assert.Equal("CV_NOT_FOUND", bobCvException.Code);
    }

    [Fact]
    public void ArchiveHidesCvFromActiveListAndRestoreBringsItBack()
    {
        var harness = CreateHarness();

        harness.CvService.ArchiveCv(1, AliceId, requesterIsAdmin: false);

        var active = harness.CvService.ListCvs(
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: false,
            new PageRequest()).Items;
        var archived = harness.CvService.ListCvs(
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: true,
            new PageRequest()).Items;
        Assert.Empty(active);
        Assert.Single(archived);
        Assert.True(archived[0].IsArchived);

        harness.CvService.RestoreCv(1, AliceId, requesterIsAdmin: false);
        var restored = harness.CvService.ListCvs(
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: false,
            new PageRequest()).Items;
        Assert.Single(restored);
    }

    [Fact]
    public void ListCvsWithoutArchivedFilterReturnsActiveAndArchivedItems()
    {
        var harness = CreateHarness();

        harness.CvService.ArchiveCv(1, AliceId, requesterIsAdmin: false);
        AddCv(harness.DbContext, AliceId, "Alice Fresh CV", DateTime.Now.AddMinutes(1));

        var page = harness.CvService.ListCvs(
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: null,
            new PageRequest(Page: 1, Size: 10));

        Assert.Equal(2, page.TotalItems);
        Assert.Equal(2, page.Items.Count);
        Assert.Contains(page.Items, cv => cv.IsArchived);
        Assert.Contains(page.Items, cv => !cv.IsArchived);
    }

    [Fact]
    public void CvListReturnsRequestedPageWithMetadata()
    {
        var harness = CreateHarness();
        AddCv(harness.DbContext, AliceId, "Alice Alpha CV", DateTime.Now.AddMinutes(1));
        AddCv(harness.DbContext, AliceId, "Alice Beta CV", DateTime.Now.AddMinutes(2));

        var page = harness.CvService.ListCvs(
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: false,
            new PageRequest(Page: 2, Size: 1));

        Assert.Equal(2, page.Page);
        Assert.Equal(1, page.Size);
        Assert.Equal(3, page.TotalItems);
        Assert.Equal(3, page.TotalPages);
        Assert.Single(page.Items);
    }

    [Fact]
    public void CvListReturnsMetadataWithoutHeavyContent()
    {
        var harness = CreateHarness();
        harness.CvService.UpdateCvContent(1, FullContent(), AliceId, requesterIsAdmin: false);

        var page = harness.CvService.ListCvs(
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: false,
            new PageRequest());

        var cv = Assert.Single(page.Items);
        Assert.Equal(1, cv.Id);
        Assert.Equal("Alice Demo CV", cv.Title);
        Assert.Null(typeof(CvListItemResponse).GetProperty("Content"));
    }

    [Fact]
    public void CvSearchStaysScopedAndPaginatesResults()
    {
        var harness = CreateHarness();
        AddCv(harness.DbContext, AliceId, "Shared Search One", DateTime.Now.AddMinutes(1));
        AddCv(harness.DbContext, AliceId, "Shared Search Two", DateTime.Now.AddMinutes(2));
        AddCv(harness.DbContext, BobId, "Shared Search Bob", DateTime.Now.AddMinutes(3));

        var page = harness.CvService.SearchCvsPage(
            "Shared Search",
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: false,
            new PageRequest(Page: 1, Size: 1, SortBy: "title", SortDirection: "asc"));

        Assert.Equal(2, page.TotalItems);
        Assert.Equal(2, page.TotalPages);
        Assert.Single(page.Items);
        Assert.Equal(AliceId, page.Items[0].OwnerUserId);
        Assert.Equal("Shared Search One", page.Items[0].Title);
    }

    [Fact]
    public void CvSortingIsAppliedBeforePagination()
    {
        var harness = CreateHarness();
        AddCv(harness.DbContext, AliceId, "Charlie CV", DateTime.Now.AddMinutes(1));
        AddCv(harness.DbContext, AliceId, "Bravo CV", DateTime.Now.AddMinutes(2));

        var page = harness.CvService.ListCvs(
            AliceId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: false,
            new PageRequest(Page: 2, Size: 1, SortBy: "title", SortDirection: "asc"));

        Assert.Equal("Bravo CV", page.Items.Single().Title);
    }

    [Fact]
    public void UserListReturnsPagedSortedResults()
    {
        var harness = CreateHarness();

        var page = harness.UserService.ListUsers(new PageRequest(
            Page: 1,
            Size: 2,
            SortBy: "email",
            SortDirection: "desc"));

        Assert.Equal(1, page.Page);
        Assert.Equal(2, page.Size);
        Assert.Equal(3, page.TotalItems);
        Assert.Equal(2, page.TotalPages);
        Assert.Collection(
            page.Items,
            user => Assert.Equal("bob@example.com", user.Email),
            user => Assert.Equal("alice@example.com", user.Email));
    }

    [Fact]
    public void InvalidPaginationAndSortInputIsRejected()
    {
        var harness = CreateHarness();

        Assert.Equal(
            "PAGINATION_PAGE_INVALID",
            Assert.Throws<BadRequestException>(() => harness.CvService.ListCvs(
                AliceId,
                requesterIsAdmin: false,
                ownerUserId: null,
                archived: false,
                new PageRequest(Page: 0))).Code);
        Assert.Equal(
            "PAGINATION_SIZE_INVALID",
            Assert.Throws<BadRequestException>(() => harness.UserService.ListUsers(new PageRequest(Size: 101))).Code);
        Assert.Equal(
            "PAGINATION_SORT_FIELD_INVALID",
            Assert.Throws<BadRequestException>(() => harness.CvService.ListCvs(
                AliceId,
                requesterIsAdmin: false,
                ownerUserId: null,
                archived: false,
                new PageRequest(SortBy: "passwordHash"))).Code);
        Assert.Equal(
            "PAGINATION_SORT_DIRECTION_INVALID",
            Assert.Throws<BadRequestException>(() => harness.UserService.ListUsers(new PageRequest(SortDirection: "sideways"))).Code);
    }

    [Fact]
    public void AliceCannotArchiveBobsCv()
    {
        var harness = CreateHarness();

        var exception = Assert.Throws<NotFoundException>(
            () => harness.CvService.ArchiveCv(2, AliceId, requesterIsAdmin: false));

        Assert.Equal("CV_NOT_FOUND", exception.Code);
    }

    [Fact]
    public void OwnerDeleteSoftDeletesCvAndKeepsSuggestions()
    {
        var harness = CreateHarness();

        harness.CvService.DeleteCv(2, BobId, requesterIsAdmin: false);

        var deleted = harness.DbContext.Cvs.Single(cv => cv.Id == 2);
        Assert.NotNull(deleted.DeletedAt);
        Assert.True(harness.DbContext.AiSuggestions.Any(suggestion => suggestion.CvId == 2));
        Assert.Empty(harness.CvService.ListCvs(
            BobId,
            requesterIsAdmin: false,
            ownerUserId: null,
            archived: false,
            new PageRequest()).Items);
        Assert.Equal(
            "CV_NOT_FOUND",
            Assert.Throws<NotFoundException>(() => harness.CvService.GetCv(2, BobId, requesterIsAdmin: false)).Code);
    }

    [Fact]
    public void CvLimitIgnoresSoftDeletedCvs()
    {
        var harness = CreateHarness();
        harness.AppSettingsService.UpdateSetting(AppSettingKeys.CvMaxPerUser, new AppSettingUpdateRequest("1"));
        harness.CvService.DeleteCv(1, AliceId, requesterIsAdmin: false);

        var created = harness.CvService.CreateCv(
            new CvCreateRequest("Alice Replacement CV", AliceId, null),
            AliceId,
            requesterIsAdmin: false);

        Assert.Equal("Alice Replacement CV", created.Title);
        Assert.Equal(AliceId, created.OwnerUserId);
    }

    [Fact]
    public void CvCreationHonorsConfiguredUserLimit()
    {
        var harness = CreateHarness();
        harness.AppSettingsService.UpdateSetting(AppSettingKeys.CvMaxPerUser, new AppSettingUpdateRequest("1"));

        var exception = Assert.Throws<BadRequestException>(
            () => harness.CvService.CreateCv(
                new CvCreateRequest("Alice Extra CV", AliceId, null),
                AliceId,
                requesterIsAdmin: false));

        Assert.Equal("CV_LIMIT_REACHED", exception.Code);
    }

    [Fact]
    public void UpdateCvContentSavesStructuredData()
    {
        var harness = CreateHarness();
        var content = new CvContent(
            new PersonalDetails("Alice Smith", "alice@example.com", "555-0100", "Tallinn"),
            "A motivated developer.",
            null, null, null, null, null);

        var updated = harness.CvService.UpdateCvContent(1, content, AliceId, requesterIsAdmin: false);

        Assert.Equal("Alice Smith", updated.Content?.PersonalDetails?.FullName);
        Assert.Equal("A motivated developer.", updated.Content?.Summary);
    }

    [Fact]
    public void UpdateCvContentPreservesLiteralText()
    {
        var harness = CreateHarness();
        var content = new CvContent(
            new PersonalDetails("<b>Alice</b>", "alice@example.com", "555-0100", "Tallinn"),
            "<script>alert('x')</script>",
            null, null, null, null, null);

        var updated = harness.CvService.UpdateCvContent(1, content, AliceId, requesterIsAdmin: false);

        Assert.Equal("<b>Alice</b>", updated.Content?.PersonalDetails?.FullName);
        Assert.Equal("<script>alert('x')</script>", updated.Content?.Summary);
    }

    [Fact]
    public void GetCvDecodesLegacyHtmlEntitiesInStoredContent()
    {
        var harness = CreateHarness();
        var cv = harness.DbContext.Cvs.Single(item => item.Id == 1);
        cv.Content = "{\"personalDetails\":{\"fullName\":\"Research &amp; Development\"},\"summary\":\"Tom &#39;TJ&#39; &amp; Co\"}";
        harness.DbContext.SaveChanges();

        var loaded = harness.CvService.GetCv(1, AliceId, requesterIsAdmin: false);

        Assert.Equal("Research & Development", loaded.Content?.PersonalDetails?.FullName);
        Assert.Equal("Tom 'TJ' & Co", loaded.Content?.Summary);
    }

    [Fact]
    public void UpdateSummarySectionPreservesOtherSections()
    {
        var harness = CreateHarness();
        harness.CvService.UpdateCvContent(1, FullContent(), AliceId, requesterIsAdmin: false);

        var updated = harness.CvService.UpdateSummarySection(
            1,
            new SummarySectionRequest("Updated summary"),
            AliceId,
            requesterIsAdmin: false);

        Assert.Equal("Updated summary", updated.Content?.Summary);
        Assert.Equal("University", updated.Content?.Education?.Single().Institution);
        Assert.Equal("Developer", updated.Content?.WorkExperience?.Single().Title);
        Assert.Equal("C#", updated.Content?.Skills?.Single().Name);
    }

    [Fact]
    public void UpdateEducationSectionPreservesOtherSections()
    {
        var harness = CreateHarness();
        harness.CvService.UpdateCvContent(1, FullContent(), AliceId, requesterIsAdmin: false);

        var updated = harness.CvService.UpdateEducationSection(
            1,
            new EducationSectionRequest(new List<EducationEntry>
            {
                new("New School", "Master", "Software Engineering", "2022", "Present")
            }),
            AliceId,
            requesterIsAdmin: false);

        Assert.Equal("Original summary", updated.Content?.Summary);
        Assert.Equal("New School", updated.Content?.Education?.Single().Institution);
        Assert.Equal("Developer", updated.Content?.WorkExperience?.Single().Title);
        Assert.Equal("C#", updated.Content?.Skills?.Single().Name);
    }

    [Fact]
    public void UpdateWorkExperienceSectionPreservesOtherSections()
    {
        var harness = CreateHarness();
        harness.CvService.UpdateCvContent(1, FullContent(), AliceId, requesterIsAdmin: false);

        var updated = harness.CvService.UpdateWorkExperienceSection(
            1,
            new WorkExperienceSectionRequest(new List<WorkEntry>
            {
                new("Acme", "Lead Developer", "2024", null, "Led delivery")
            }),
            AliceId,
            requesterIsAdmin: false);

        Assert.Equal("Original summary", updated.Content?.Summary);
        Assert.Equal("University", updated.Content?.Education?.Single().Institution);
        Assert.Equal("Lead Developer", updated.Content?.WorkExperience?.Single().Title);
        Assert.Equal("C#", updated.Content?.Skills?.Single().Name);
    }

    [Fact]
    public void UpdateSkillsSectionPreservesOtherSections()
    {
        var harness = CreateHarness();
        harness.CvService.UpdateCvContent(1, FullContent(), AliceId, requesterIsAdmin: false);

        var updated = harness.CvService.UpdateSkillsSection(
            1,
            new SkillsSectionRequest(new List<SkillEntry>
            {
                new("TypeScript", "Intermediate")
            }),
            AliceId,
            requesterIsAdmin: false);

        Assert.Equal("Original summary", updated.Content?.Summary);
        Assert.Equal("University", updated.Content?.Education?.Single().Institution);
        Assert.Equal("Developer", updated.Content?.WorkExperience?.Single().Title);
        Assert.Equal("TypeScript", updated.Content?.Skills?.Single().Name);
    }

    [Fact]
    public void UpdateLanguagesSectionPreservesOtherSections()
    {
        var harness = CreateHarness();
        harness.CvService.UpdateCvContent(1, FullContent(), AliceId, requesterIsAdmin: false);

        var updated = harness.CvService.UpdateLanguagesSection(
            1,
            new LanguagesSectionRequest(new List<LanguageEntry>
            {
                new("Estonian", "Native")
            }),
            AliceId,
            requesterIsAdmin: false);

        Assert.Equal("Original summary", updated.Content?.Summary);
        Assert.Equal("University", updated.Content?.Education?.Single().Institution);
        Assert.Equal("Developer", updated.Content?.WorkExperience?.Single().Title);
        Assert.Equal("C#", updated.Content?.Skills?.Single().Name);
        Assert.Equal("Estonian", updated.Content?.Languages?.Single().Name);
        Assert.Equal("Portfolio", updated.Content?.Links?.Single().Label);
    }

    [Fact]
    public void UpdateLinksSectionPreservesOtherSections()
    {
        var harness = CreateHarness();
        harness.CvService.UpdateCvContent(1, FullContent(), AliceId, requesterIsAdmin: false);

        var updated = harness.CvService.UpdateLinksSection(
            1,
            new LinksSectionRequest(new List<LinkEntry>
            {
                new("GitHub", "https://github.com/alice")
            }),
            AliceId,
            requesterIsAdmin: false);

        Assert.Equal("Original summary", updated.Content?.Summary);
        Assert.Equal("University", updated.Content?.Education?.Single().Institution);
        Assert.Equal("Developer", updated.Content?.WorkExperience?.Single().Title);
        Assert.Equal("C#", updated.Content?.Skills?.Single().Name);
        Assert.Equal("English", updated.Content?.Languages?.Single().Name);
        Assert.Equal("GitHub", updated.Content?.Links?.Single().Label);
    }

    [Fact]
    public void NonOwnerCannotUpdateCvSection()
    {
        var harness = CreateHarness();

        var exception = Assert.Throws<NotFoundException>(
            () => harness.CvService.UpdateSummarySection(
                2,
                new SummarySectionRequest("Hidden update"),
                AliceId,
                requesterIsAdmin: false));

        Assert.Equal("CV_NOT_FOUND", exception.Code);
    }

    [Fact]
    public void AdminCannotUpdateOtherUsersCvSection()
    {
        var harness = CreateHarness();

        var exception = Assert.Throws<NotFoundException>(() => harness.CvService.UpdateSkillsSection(
            2,
            new SkillsSectionRequest(new List<SkillEntry>
            {
                new("SQL", "Advanced")
            }),
            AdminId,
            requesterIsAdmin: true));

        Assert.Equal("CV_NOT_FOUND", exception.Code);
    }

    [Fact]
    public async Task AiActionsRequireCvAccessAndAllowAdminOwnCv()
    {
        var harness = CreateHarness();

        var exception = Assert.Throws<NotFoundException>(
            () => harness.AiService.ListSuggestions(2, AliceId, requesterIsAdmin: false));
        Assert.Equal("CV_NOT_FOUND", exception.Code);

        var adminOtherCvException = Assert.Throws<NotFoundException>(
            () => harness.AiService.ListSuggestions(2, AdminId, requesterIsAdmin: true));
        var created = await harness.AiService.ImproveSection("summary", 3, AdminId, requesterIsAdmin: true);

        Assert.Equal("CV_NOT_FOUND", adminOtherCvException.Code);
        Assert.Equal(3, created.CvId);
    }

    [Fact]
    public async Task AiActionsCanBeDisabledBySetting()
    {
        var harness = CreateHarness();
        harness.AppSettingsService.UpdateSetting(AppSettingKeys.AiEnabled, new AppSettingUpdateRequest("false"));

        var exception = await Assert.ThrowsAsync<BadRequestException>(
            () => harness.AiService.ImproveSection("summary", 1, AliceId, requesterIsAdmin: false));

        Assert.Equal("AI_DISABLED", exception.Code);
    }

    [Fact]
    public void AppSettingsListOnlyConfiguredNonSensitiveSettings()
    {
        var harness = CreateHarness();
        harness.DbContext.AppSettings.Add(new AppSetting
        {
            Key = "admin.email",
            Value = "admin@example.com",
            Description = "legacy admin marker"
        });
        harness.DbContext.SaveChanges();

        var settings = harness.AppSettingsService.ListSettings();

        Assert.Collection(
            settings,
            setting => Assert.Equal(AppSettingKeys.ApplicationDisplayName, setting.Key),
            setting => Assert.Equal(AppSettingKeys.AiEnabled, setting.Key),
            setting => Assert.Equal(AppSettingKeys.CvMaxPerUser, setting.Key),
            setting => Assert.Equal(AppSettingKeys.AiTokenTrackingEnabled, setting.Key),
            setting => Assert.Equal(AppSettingKeys.AiTokenLimitMode, setting.Key),
            setting => Assert.Equal(AppSettingKeys.AiTokenLimitPeriod, setting.Key),
            setting => Assert.Equal(AppSettingKeys.AiTokenLimitPerUser, setting.Key),
            setting => Assert.Equal(AppSettingKeys.AiTokenLimitGlobal, setting.Key));
        Assert.DoesNotContain(settings, setting => setting.Key == "admin.email");
        Assert.DoesNotContain(settings, setting => string.IsNullOrWhiteSpace(setting.DisplayName));
    }

    [Fact]
    public void AppSettingsUpdateValidatesAndNormalizesValues()
    {
        var harness = CreateHarness();

        var aiSetting = harness.AppSettingsService.UpdateSetting(
            AppSettingKeys.AiEnabled,
            new AppSettingUpdateRequest(" FALSE "));
        var maxSetting = harness.AppSettingsService.UpdateSetting(
            AppSettingKeys.CvMaxPerUser,
            new AppSettingUpdateRequest("3"));
        harness.AppSettingsService.UpdateSetting(
            AppSettingKeys.ApplicationDisplayName,
            new AppSettingUpdateRequest("Talent Desk"));

        var runtimeSettings = harness.AppSettingsService.GetRuntimeSettings();
        var exception = Assert.Throws<BadRequestException>(
            () => harness.AppSettingsService.UpdateSetting(
                AppSettingKeys.CvMaxPerUser,
                new AppSettingUpdateRequest("0")));

        Assert.Equal("false", aiSetting.Value);
        Assert.Equal("3", maxSetting.Value);
        Assert.Equal("Talent Desk", runtimeSettings.ApplicationDisplayName);
        Assert.False(runtimeSettings.AiEnabled);
        Assert.Equal(3, runtimeSettings.MaxCvsPerUser);
        Assert.Equal("SETTING_INVALID", exception.Code);
    }

    [Fact]
    public void AppSettingsUpdateNormalizesEnumValueAndRejectsUnknownOnes()
    {
        var harness = CreateHarness();

        // An allowed value is accepted case-insensitively and stored in its canonical form.
        var mode = harness.AppSettingsService.UpdateSetting(
            AppSettingKeys.AiTokenLimitMode,
            new AppSettingUpdateRequest(" HARD "));

        var exception = Assert.Throws<BadRequestException>(
            () => harness.AppSettingsService.UpdateSetting(
                AppSettingKeys.AiTokenLimitMode,
                new AppSettingUpdateRequest("sometimes")));

        Assert.Equal(AiTokenLimitModes.Hard, mode.Value);
        Assert.Equal("hard", harness.AppSettingsService.GetAiTokenLimitMode());
        Assert.Equal("SETTING_INVALID", exception.Code);
    }

    private static TestHarness CreateHarness()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var dbContext = new AppDbContext(options);

        Seed(dbContext);

        var appSettingsService = new AppSettingsService(dbContext);
        var cvService = new CvService(dbContext, new CvMapper(), appSettingsService);
        var aiService = new AiApplicationService(cvService, new FixedAiService(), dbContext, appSettingsService);
        var currentUser = new CurrentUser(AdminId, "admin@example.com", "Admin User", Admin: true);
        var userService = new UserService(
            dbContext,
            new FixedCurrentUserAccessor(currentUser));
        return new TestHarness(dbContext, cvService, aiService, appSettingsService, userService);
    }

    private static void Seed(AppDbContext dbContext)
    {
        var now = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
        var admin = new UserAccount { Id = AdminId, Email = "admin@example.com", DisplayName = "Admin User", PasswordHash = "hash", CreatedAt = now };
        var alice = new UserAccount { Id = AliceId, Email = "alice@example.com", DisplayName = "Alice Student", PasswordHash = "hash", CreatedAt = now };
        var bob = new UserAccount { Id = BobId, Email = "bob@example.com", DisplayName = "Bob Student", PasswordHash = "hash", CreatedAt = now };

        dbContext.Users.AddRange(admin, alice, bob);
        dbContext.Cvs.AddRange(
            new Cv { Id = 1, Owner = alice, OwnerUserId = alice.Id, Title = "Alice Demo CV", CreatedAt = now, UpdatedAt = now },
            new Cv { Id = 2, Owner = bob, OwnerUserId = bob.Id, Title = "Bob Demo CV", CreatedAt = now, UpdatedAt = now },
            new Cv { Id = 3, Owner = admin, OwnerUserId = admin.Id, Title = "Admin Demo CV", CreatedAt = now, UpdatedAt = now });
        dbContext.AiSuggestions.Add(new AiSuggestion
        {
            Id = 1,
            CvId = 2,
            ActionType = AiActionType.IMPROVE_SUMMARY,
            OriginalText = "Bob CV",
            SuggestedText = "Improved Bob CV",
            Status = "PENDING",
            CreatedAt = now
        });
        dbContext.SaveChanges();
    }

    private static CvContent FullContent()
    {
        return new CvContent(
            new PersonalDetails("Alice Smith", "alice@example.com", "555-0100", "Tallinn"),
            "Original summary",
            new List<EducationEntry>
            {
                new("University", "Bachelor", "Computer Science", "2018", "2021")
            },
            new List<WorkEntry>
            {
                new("Net Group", "Developer", "2021", "2024", "Built applications")
            },
            new List<SkillEntry>
            {
                new("C#", "Advanced")
            },
            new List<LanguageEntry>
            {
                new("English", "Fluent")
            },
            new List<LinkEntry>
            {
                new("Portfolio", "https://example.com")
            });
    }

    private static void AddCv(AppDbContext dbContext, long ownerUserId, string title, DateTime updatedAt)
    {
        var owner = dbContext.Users.Single(user => user.Id == ownerUserId);
        dbContext.Cvs.Add(new Cv
        {
            Owner = owner,
            OwnerUserId = owner.Id,
            Title = title,
            CreatedAt = updatedAt,
            UpdatedAt = updatedAt
        });
        dbContext.SaveChanges();
    }

    private sealed record TestHarness(
        AppDbContext DbContext,
        CvService CvService,
        AiApplicationService AiService,
        AppSettingsService AppSettingsService,
        UserService UserService);

    private sealed class FixedAiService : IAiService
    {
        public Task<AiCompletion> SuggestAsync(AiActionType actionType, string input, string? jobPosition = null) =>
            Task.FromResult(new AiCompletion("Fixed suggestion", new AiTokenCount(10, 5, 15), "test-model"));
    }

    private sealed class FixedCurrentUserAccessor : ICurrentUserAccessor
    {
        private readonly CurrentUser _currentUser;

        public FixedCurrentUserAccessor(CurrentUser currentUser)
        {
            _currentUser = currentUser;
        }

        public CurrentUser GetRequiredUser()
        {
            return _currentUser;
        }
    }
}

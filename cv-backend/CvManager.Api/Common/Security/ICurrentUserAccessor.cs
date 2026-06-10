namespace CvManager.Common.Security;

// Resolves the identity making the current request. The concrete implementation
// today parses the demo bearer token; once the real authentication pipeline lands
// it can be re-implemented to read HttpContext.User claims without touching callers.
public interface ICurrentUserAccessor
{
    CurrentUser GetRequiredUser();
}

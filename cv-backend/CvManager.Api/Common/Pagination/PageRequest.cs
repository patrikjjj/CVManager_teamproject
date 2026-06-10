using CvManager.Common.Exceptions;

namespace CvManager.Common.Pagination;

public record PageRequest(
    int Page = 1,
    int Size = 10,
    string? SortBy = null,
    string? SortDirection = null)
{
    public const int MaxSize = 100;

    public NormalizedPageRequest Normalize(string defaultSortBy, string defaultSortDirection)
    {
        if (Page < 1)
        {
            throw new BadRequestException("Page must be greater than zero", "PAGINATION_PAGE_INVALID");
        }

        if (Size < 1 || Size > MaxSize)
        {
            throw new BadRequestException("Size must be between 1 and 100", "PAGINATION_SIZE_INVALID");
        }

        var sortBy = string.IsNullOrWhiteSpace(SortBy) ? defaultSortBy : SortBy.Trim();
        var sortDirection = string.IsNullOrWhiteSpace(SortDirection) ? defaultSortDirection : SortDirection.Trim();

        if (!sortDirection.Equals("asc", StringComparison.OrdinalIgnoreCase)
            && !sortDirection.Equals("desc", StringComparison.OrdinalIgnoreCase))
        {
            throw new BadRequestException("Sort direction must be asc or desc", "PAGINATION_SORT_DIRECTION_INVALID");
        }

        return new NormalizedPageRequest(
            Page,
            Size,
            sortBy,
            sortDirection.Equals("desc", StringComparison.OrdinalIgnoreCase));
    }
}

public record NormalizedPageRequest(
    int Page,
    int Size,
    string SortBy,
    bool Descending);

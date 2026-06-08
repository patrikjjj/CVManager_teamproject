namespace CvManager.Common.Pagination;

public record PageResponse<T>(
    IReadOnlyList<T> Items,
    int Page,
    int Size,
    long TotalItems,
    int TotalPages);

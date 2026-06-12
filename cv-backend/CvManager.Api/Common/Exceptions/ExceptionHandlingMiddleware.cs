namespace CvManager.Common.Exceptions;

// Centralized exception handling: converts exceptions into JSON error responses.
public class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;

    public ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (NotFoundException exception)
        {
            await WriteAsync(context, StatusCodes.Status404NotFound,
                ErrorResponse.Of(exception.Message, exception.Code, Array.Empty<string>()));
        }
        catch (BadRequestException exception)
        {
            await WriteAsync(context, StatusCodes.Status400BadRequest,
                ErrorResponse.Of(exception.Message, exception.Code, Array.Empty<string>()));
        }
        catch (UnauthorizedRequestException exception)
        {
            await WriteAsync(context, StatusCodes.Status401Unauthorized,
                ErrorResponse.Of(exception.Message, exception.Code, Array.Empty<string>()));
        }
        catch (ForbiddenException exception)
        {
            await WriteAsync(context, StatusCodes.Status403Forbidden,
                ErrorResponse.Of(exception.Message, exception.Code, Array.Empty<string>()));
        }
        catch (TooManyRequestsException exception)
        {
            await WriteAsync(context, StatusCodes.Status429TooManyRequests,
                ErrorResponse.Of(exception.Message, exception.Code, Array.Empty<string>()));
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Unhandled exception");
            await WriteAsync(context, StatusCodes.Status500InternalServerError,
                ErrorResponse.Of("Unexpected server error", "INTERNAL_ERROR", Array.Empty<string>()));
        }
    }

    private static Task WriteAsync(HttpContext context, int statusCode, ErrorResponse body)
    {
        context.Response.StatusCode = statusCode;
        return context.Response.WriteAsJsonAsync(body);
    }
}

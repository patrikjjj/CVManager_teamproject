using CvManager.Cvs.Dto;
using CvManager.Cvs.Model;

namespace CvManager.Cvs.Mapper;

public class CvMapper
{
    public CvResponse ToResponse(Cv cv)
    {
        return new CvResponse(
            cv.Id,
            cv.Owner.Id,
            cv.Owner.Email,
            cv.Title,
            cv.UploadedHtmlFilePath,
            cv.IsArchived,
            cv.CreatedAt,
            cv.UpdatedAt);
    }
}

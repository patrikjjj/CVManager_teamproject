import { Link } from 'react-router-dom';
import { formatDateTime } from '../../../lib/formatters';
import { Cv } from '../cvApi';

type CvTableProps = {
  cvs: Cv[];
};

export function CvTable({ cvs }: CvTableProps) {
  if (cvs.length === 0) {
    return <p className="muted">No CVs found.</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Title</th>
            <th>Owner</th>
            <th>Status</th>
            <th>File</th>
            <th>Updated</th>
          </tr>
        </thead>
        <tbody>
          {cvs.map((cv) => (
            <tr key={cv.id}>
              <td>
                <Link to={`/cvs/${cv.id}`}>{cv.title}</Link>
              </td>
              <td>{cv.ownerEmail}</td>
              <td>{cv.isArchived ? 'Archived' : 'Active'}</td>
              <td>{cv.uploadedHtmlFilePath}</td>
              <td>{formatDateTime(cv.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

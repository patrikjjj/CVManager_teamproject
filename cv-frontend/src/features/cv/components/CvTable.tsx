import { Link } from 'react-router-dom';
import { formatDateTime } from '../../../lib/formatters';
import { Cv, CvSortBy, SortDirection } from '../cvApi';

type CvTableProps = {
  cvs: Cv[];
  sortBy: CvSortBy;
  sortDirection: SortDirection;
  onSortChange: (sortBy: CvSortBy) => void;
};

export function CvTable({ cvs, sortBy, sortDirection, onSortChange }: CvTableProps) {
  if (cvs.length === 0) {
    return <p className="muted">No CVs found.</p>;
  }

  function sortLabel(field: CvSortBy, label: string) {
    if (sortBy !== field) {
      return label;
    }

    return `${label} ${sortDirection === 'asc' ? 'Asc' : 'Desc'}`;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>
              <button className="table-sort" type="button" onClick={() => onSortChange('title')}>
                {sortLabel('title', 'Title')}
              </button>
            </th>
            <th>
              <button className="table-sort" type="button" onClick={() => onSortChange('ownerEmail')}>
                {sortLabel('ownerEmail', 'Owner')}
              </button>
            </th>
            <th>Status</th>
            <th>File</th>
            <th>
              <button className="table-sort" type="button" onClick={() => onSortChange('updatedAt')}>
                {sortLabel('updatedAt', 'Updated')}
              </button>
            </th>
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

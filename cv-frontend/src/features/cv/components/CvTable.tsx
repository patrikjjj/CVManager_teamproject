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
    return (
      <div className="empty-state">
        <p className="empty-state-title">No CVs found</p>
        <p className="muted">Create a new CV or adjust your search to see results here.</p>
      </div>
    );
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
                <Link to={`/cvs/${cv.id}`} className="cv-title-link">{cv.title}</Link>
              </td>
              <td className="td-mut">{cv.ownerEmail}</td>
              <td>
                <span className={`chip ${cv.isArchived ? '' : 'ok'}`}>
                  {cv.isArchived ? 'Archived' : 'Active'}
                </span>
              </td>
              <td className="td-mut">{formatDateTime(cv.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

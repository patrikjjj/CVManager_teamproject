import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { PageHeader } from '../../components/PageHeader';
import { getCurrentUser } from '../auth/authStore';
import { uploadCv } from './cvApi';

export function CvUploadPage() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError('Choose an HTML file first.');
      return;
    }
    if (!currentUser) {
      setError('Log in before uploading a CV.');
      return;
    }

    const data = new FormData();
    data.append('ownerUserId', String(currentUser.userId));
    data.append('title', title);
    data.append('file', file);

    setLoading(true);
    setError('');
    try {
      const cv = await uploadCv(data);
      navigate(`/cvs/${cv.id}`);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Upload failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="page-section narrow">
      <PageHeader title="Upload CV" description={currentUser ? `Owner: ${currentUser.email}` : 'Log in to upload a CV.'} />
      <form className="form-stack" onSubmit={handleSubmit}>
        <FormField label="Title" htmlFor="title">
          <TextInput id="title" value={title} onChange={(event) => setTitle(event.target.value)} />
        </FormField>
        <FormField label="HTML file" htmlFor="file">
          <input
            id="file"
            className="file-input"
            type="file"
            accept=".html,.htm,text/html"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </FormField>
        {error ? <ErrorMessage message={error} /> : null}
        <Button type="submit" disabled={loading}>
          {loading ? 'Uploading...' : 'Upload'}
        </Button>
      </form>
    </section>
  );
}

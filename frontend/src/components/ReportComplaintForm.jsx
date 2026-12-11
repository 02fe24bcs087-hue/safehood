import { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import LocationPicker from './LocationPicker';

const CATEGORIES = [
  'Streetlight',
  'Road damage',
  'Footpath',
  'Other safety issue',
];

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export default function ReportComplaintForm({ onSubmitted }) {
  const [category, setCategory] = useState('Streetlight');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [location, setLocation] = useState(null);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Clean up object URL when photo changes or component unmounts
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(e) {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please choose a JPG, PNG, or WEBP image.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError('Photo is larger than 5 MB. Please choose a smaller photo.');
      e.target.value = '';
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Frontend validation
    if (title.trim().length < 4) {
      setError('Please enter a short title (at least 4 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please describe the problem (at least 10 characters).');
      return;
    }
    if (!photo) {
      setError('Please upload a photo of the safety issue.');
      return;
    }
    if (!location) {
      setError('Please pin the exact issue location on the map.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      formData.append('photo', photo);
      formData.append('lat', String(location.lat));
      formData.append('lng', String(location.lng));

      const data = await apiRequest('/api/complaints', {
        method: 'POST',
        body: formData,
      });

      setSuccess(`Complaint "${data.complaint.title}" submitted! Status: ${data.complaint.status}`);
      setTitle('');
      setDescription('');
      setPhoto(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
      setLocation(null);

      if (onSubmitted) onSubmitted(data.complaint);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <h2 className="card-title">Report a Safety Issue</h2>
      <p className="card-subtitle">
        Upload a clear photo and pin the exact spot so the department can fix it.
      </p>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="category">
              Category
            </label>
            <select
              id="category"
              className="form-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="title">
              Issue Title
            </label>
            <input
              id="title"
              type="text"
              className="form-input"
              placeholder="e.g. Broken streetlight near Gate 2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="description">
            Description
          </label>
          <textarea
            id="description"
            className="form-input form-textarea"
            rows="3"
            placeholder="Describe what is broken and any landmark nearby..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="photo">
            Photo of the Issue (JPG, PNG, WEBP — max 5 MB)
          </label>
          <input
            id="photo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="form-input"
            onChange={handleFileChange}
          />
          {previewUrl && (
            <div className="photo-preview-box">
              <img src={previewUrl} alt="Complaint preview" className="photo-preview" />
            </div>
          )}
        </div>

        <div className="form-group">
          <label className="form-label">Exact Location Pin</label>
          <LocationPicker location={location} onChange={setLocation} />
        </div>

        <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
          {submitting ? 'Uploading & Submitting...' : 'Submit Complaint'}
        </button>
      </form>
    </div>
  );
}

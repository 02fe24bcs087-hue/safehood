import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useToast } from '../context/ToastContext';
import LocationPicker from '../components/LocationPicker';
import MultiPhotoUpload from '../components/MultiPhotoUpload';

const CATEGORY_TILES = [
  { name: 'Streetlight', img: '/photos/worker-streetlight.webp' },
  { name: 'Footpath', img: '/photos/cat-footpath.jpg' },
  { name: 'Garbage', img: '/photos/cat-garbage.jpg' },
  { name: 'Water', img: '/photos/cat-water.jpg' },
  { name: 'Drain', img: '/photos/cat-drain.jpg' },
  { name: 'Park', img: '/photos/cat-park.jpg' },
];

/**
 * 3-Step Report Issue Wizard:
 * (1) Issue Details + photo Category Tiles
 * (2) Upload 1 to 3 Photos (with preview & X delete)
 * (3) Location on Map
 */
export default function UserReportIssuePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [step, setStep] = useState(1);
  const [category, setCategory] = useState('Streetlight');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [photos, setPhotos] = useState([]);
  const [location, setLocation] = useState(null);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleNextStep() {
    setError('');
    if (step === 1) {
      if (title.trim().length < 4) {
        setError('Please enter a short issue title (at least 4 characters).');
        return;
      }
      if (description.trim().length < 10) {
        setError('Please enter a brief description (at least 10 characters).');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (photos.length < 1) {
        setError('Please upload 1 to 3 photos of the issue.');
        return;
      }
      setStep(3);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (photos.length < 1) {
      setError('Please upload 1 to 3 photos of the issue.');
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
      formData.append('address', address.trim());
      photos.forEach((file) => formData.append('photos', file));
      formData.append('lat', String(location.lat));
      formData.append('lng', String(location.lng));

      const data = await apiRequest('/api/complaints', {
        method: 'POST',
        body: formData,
      });

      showToast('Issue reported successfully!');
      navigate(`/complaints/${data.complaint._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <h1 className="page-title">Report Safety Issue</h1>
          <p className="page-subtitle">Complete these 3 quick steps so our team can fix it.</p>
        </div>
      </div>

      {/* Wizard Step Indicator */}
      <div className="wizard-steps-bar">
        {[
          { num: 1, label: '1. Issue Details' },
          { num: 2, label: '2. Upload Photos (1–3)' },
          { num: 3, label: '3. Pin Location' },
        ].map((s) => (
          <button
            key={s.num}
            type="button"
            className={`wizard-step-pill ${step === s.num ? 'active' : ''} ${
              step > s.num ? 'done' : ''
            }`}
            onClick={() => {
              if (s.num < step) setStep(s.num);
            }}
          >
            {step > s.num ? <Check size={14} /> : null}
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      <div className="card">
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {/* STEP 1: Issue Details + Photo Category Tiles */}
          {step === 1 && (
            <div className="page-enter">
              <div className="form-group">
                <label className="form-label">Select Category (Tap a tile)</label>
                <div className="category-tiles-grid">
                  {CATEGORY_TILES.map((cat) => {
                    const selected = category === cat.name;
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        className={`category-tile ${selected ? 'selected' : ''}`}
                        onClick={() => setCategory(cat.name)}
                      >
                        <img src={cat.img} alt={cat.name} className="category-tile-img" />
                        <span className="category-tile-label">{cat.name}</span>
                        {selected && (
                          <span className="category-tile-check">
                            <Check size={14} strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label" htmlFor="rep-title">
                    Issue Title
                  </label>
                  <input
                    id="rep-title"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Broken Streetlight near Gate 2"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="rep-addr">
                    Area / Landmark (Optional)
                  </label>
                  <input
                    id="rep-addr"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Sector 12, Near Park"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="rep-desc">
                  Description
                </label>
                <textarea
                  id="rep-desc"
                  rows="3"
                  className="form-input form-textarea"
                  placeholder="Explain the problem and any nearby landmark..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="wizard-actions">
                <span />
                <button
                  type="button"
                  className="btn btn-primary btn-shine"
                  onClick={handleNextStep}
                >
                  Next: Upload Photos <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Upload 1-3 Photos */}
          {step === 2 && (
            <div className="page-enter">
              <div className="form-group">
                <MultiPhotoUpload
                  files={photos}
                  onChange={setPhotos}
                  onError={setError}
                  inputId="report-photos-input"
                  label="Photos of the Problem (1 to 3 photos — JPG, PNG, WEBP, max 5 MB each)"
                />
              </div>

              <div className="wizard-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setStep(1)}
                >
                  <ArrowLeft size={16} /> Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-shine"
                  onClick={handleNextStep}
                >
                  Next: Pin Location <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Location on Map */}
          {step === 3 && (
            <div className="page-enter">
              <div className="form-group">
                <label className="form-label">Pin Exact Location on Map</label>
                <LocationPicker location={location} onChange={setLocation} />
              </div>

              <div className="wizard-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setStep(2)}
                >
                  <ArrowLeft size={16} /> Back
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-shine"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting Report...' : 'Submit Report'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

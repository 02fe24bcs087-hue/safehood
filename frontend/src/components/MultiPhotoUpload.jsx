import { useEffect, useState } from 'react';
import { UploadCloud, X } from 'lucide-react';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/**
 * Reusable 1-to-3 photo selector with full uncropped previews and X remove buttons.
 */
export default function MultiPhotoUpload({
  files = [],
  onChange,
  onError,
  inputId = 'multi-photo-input',
  label = 'Upload 1 to 3 photos (JPG, PNG, WEBP — max 5 MB each)',
}) {
  const [previews, setPreviews] = useState([]);

  useEffect(() => {
    const nextUrls = files.map((file) => URL.createObjectURL(file));
    setPreviews(nextUrls);
    return () => {
      nextUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [files]);

  function handleSelect(e) {
    if (onError) onError('');
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (picked.length === 0) return;

    const remainingSlots = 3 - files.length;
    if (remainingSlots <= 0) {
      if (onError) onError('You can upload at most 3 photos. Remove one first.');
      return;
    }

    const validNew = [];
    for (const file of picked.slice(0, remainingSlots)) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        if (onError) onError('Only JPG, PNG, and WEBP image files are allowed.');
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        if (onError) onError(`"${file.name}" exceeds 5 MB limit.`);
        return;
      }
      validNew.push(file);
    }

    if (picked.length > remainingSlots && onError) {
      onError('Only the first 3 photos were kept (maximum 3 allowed).');
    }

    onChange([...files, ...validNew]);
  }

  function handleRemove(index) {
    if (onError) onError('');
    onChange(files.filter((_, i) => i !== index));
  }

  return (
    <div className="multi-upload-wrap">
      <div className="label-row" style={{ marginBottom: '6px' }}>
        <label className="form-label" style={{ marginBottom: 0 }}>
          {label}
        </label>
        <span className="location-hint">{files.length} / 3 selected</span>
      </div>

      {files.length < 3 && (
        <label className="upload-dropzone" htmlFor={inputId}>
          <UploadCloud size={26} color="#166534" />
          <span>
            {files.length === 0
              ? 'Tap to choose 1–3 photos from camera or gallery'
              : `Add more photos (${3 - files.length} remaining)`}
          </span>
          <input
            id={inputId}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            onChange={handleSelect}
            style={{ display: 'none' }}
          />
        </label>
      )}

      {previews.length > 0 && (
        <div
          className={`photo-gallery-grid cols-${Math.min(previews.length, 3)}`}
          style={{ marginTop: '12px' }}
        >
          {previews.map((url, idx) => (
            <div key={url} className="upload-preview-card">
              <button
                type="button"
                className="upload-remove-btn"
                onClick={() => handleRemove(idx)}
                aria-label={`Remove photo ${idx + 1}`}
                title="Remove photo"
              >
                <X size={15} />
              </button>
              <img
                src={url}
                alt={`Selected preview ${idx + 1}`}
                className="gallery-img-full"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

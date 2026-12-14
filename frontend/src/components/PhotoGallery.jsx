import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { getOptimizedImageUrl } from '../utils/api';

/**
 * Flipkart-style compact photo gallery:
 * - Main photo box: 600x400 on desktop (full width, max 400px tall on mobile)
 * - object-fit: contain (full photo visible, zero crop)
 * - Smooth horizontal slide transition
 * - Left/right arrows, dots, 80x80 thumbnail strip & touch swipe when 2-3 photos
 * - Clicking main photo opens full-screen lightbox
 * - mode="card" uses a compact 220px uncropped frame for list cards
 */
export default function PhotoGallery({
  photos = [],
  fallbackUrl = '',
  altPrefix = 'Issue photo',
  mode = 'flipkart',
}) {
  const list =
    Array.isArray(photos) && photos.length > 0
      ? photos.filter(Boolean)
      : fallbackUrl
      ? [fallbackUrl]
      : [];

  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const touchStartX = useRef(null);

  useEffect(() => {
    if (activeIdx >= list.length) setActiveIdx(0);
  }, [list.length, activeIdx]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    function onKeyDown(e) {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') setLightboxIdx((i) => (i + 1) % list.length);
      if (e.key === 'ArrowLeft') setLightboxIdx((i) => (i - 1 + list.length) % list.length);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, list.length]);

  if (list.length === 0) return null;

  const hasMultiple = list.length > 1;

  function goPrev(e) {
    if (e) e.stopPropagation();
    setActiveIdx((i) => (i - 1 + list.length) % list.length);
  }

  function goNext(e) {
    if (e) e.stopPropagation();
    setActiveIdx((i) => (i + 1) % list.length);
  }

  function handleTouchStart(e) {
    if (!hasMultiple) return;
    touchStartX.current = e.touches[0].clientX;
  }

  function handleTouchEnd(e) {
    if (!hasMultiple || touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    touchStartX.current = null;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goNext();
      else goPrev();
    }
  }

  return (
    <>
      <div className={mode === 'card' ? 'fk-card-gallery' : 'fk-gallery-wrap'}>
        {/* Main Photo Box */}
        <div
          className={mode === 'card' ? 'fk-card-stage' : 'fk-main-stage'}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="fk-slide-track"
            style={{ transform: `translateX(-${activeIdx * 100}%)` }}
          >
            {list.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                className="fk-slide-item"
                onClick={() => setLightboxIdx(idx)}
                title="Click to view full screen"
              >
                <img
                  src={getOptimizedImageUrl(src, {
                    width: mode === 'card' ? 480 : 960,
                  })}
                  alt={`${altPrefix} ${idx + 1}`}
                  className="fk-main-img"
                  loading="lazy"
                />
              </button>
            ))}
          </div>

          <span className="gallery-zoom-hint">
            <Maximize2 size={12} /> Full View
          </span>

          {hasMultiple && (
            <>
              <button
                type="button"
                className="fk-arrow-btn left"
                onClick={goPrev}
                aria-label="Previous photo"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                className="fk-arrow-btn right"
                onClick={goNext}
                aria-label="Next photo"
              >
                <ChevronRight size={20} />
              </button>
            </>
          )}
        </div>

        {/* Dots (1 dot per photo when 2-3 photos) */}
        {hasMultiple && (
          <div className="fk-dots-row">
            {list.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`fk-dot ${idx === activeIdx ? 'active' : ''}`}
                onClick={() => setActiveIdx(idx)}
                aria-label={`Photo ${idx + 1}`}
              />
            ))}
          </div>
        )}

        {/* 80x80 Thumbnail Strip (Flipkart detail mode when 2-3 photos) */}
        {mode !== 'card' && hasMultiple && (
          <div className="fk-thumb-strip">
            {list.map((src, idx) => (
              <button
                key={`${src}-thumb-${idx}`}
                type="button"
                className={`fk-thumb-btn ${idx === activeIdx ? 'active' : ''}`}
                onClick={() => setActiveIdx(idx)}
              >
                <img
                  src={getOptimizedImageUrl(src, { width: 180 })}
                  alt={`${altPrefix} thumbnail ${idx + 1}`}
                  className="fk-thumb-img"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Full-Screen Lightbox */}
      {lightboxIdx !== null && (
        <div
          className="lightbox-backdrop"
          onClick={() => setLightboxIdx(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            className="lightbox-close-btn"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close full view"
          >
            <X size={22} />
          </button>

          {hasMultiple && (
            <button
              type="button"
              className="lightbox-nav-btn left"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx - 1 + list.length) % list.length);
              }}
              aria-label="Previous photo"
            >
              <ChevronLeft size={26} />
            </button>
          )}

          <img
            src={list[lightboxIdx]}
            alt={`${altPrefix} full view`}
            className="lightbox-full-img"
            onClick={(e) => e.stopPropagation()}
          />

          {hasMultiple && (
            <button
              type="button"
              className="lightbox-nav-btn right"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx + 1) % list.length);
              }}
              aria-label="Next photo"
            >
              <ChevronRight size={26} />
            </button>
          )}
        </div>
      )}
    </>
  );
}

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import AnimatedNumber from './AnimatedNumber';

const SLICES = [
  { key: 'Reported', label: 'Reported', color: '#64748b' },
  { key: 'Verified', label: 'Verified', color: '#2563eb' },
  { key: 'In Progress', label: 'In Progress', color: '#ea580c' },
  { key: 'Resolved', label: 'Resolved', color: '#16a34a' },
];

/**
 * SVG Donut Chart for Complaints by Status (draws itself in smoothly).
 */
export default function DonutChart({ byStatus = {}, total = 0 }) {
  const circleRefs = useRef([]);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = total > 0 ? total : 1;

  let cumulativeOffset = 0;
  const segments = SLICES.map((slice) => {
    const count = byStatus[slice.key] || 0;
    const length = total > 0 ? (count / safeTotal) * circumference : 0;
    const seg = {
      ...slice,
      count,
      length,
      offset: -cumulativeOffset,
    };
    cumulativeOffset += length;
    return seg;
  });

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    circleRefs.current.forEach((el, idx) => {
      if (!el) return;
      const targetLen = segments[idx]?.length || 0;
      gsap.fromTo(
        el,
        { strokeDasharray: `0 ${circumference}` },
        {
          strokeDasharray: `${targetLen} ${circumference}`,
          duration: 0.6,
          delay: idx * 0.08,
          ease: 'power2.out',
        }
      );
    });
  }, [total, byStatus.Reported, byStatus.Verified, byStatus['In Progress'], byStatus.Resolved]);

  return (
    <div className="donut-wrap">
      <div className="donut-svg-box">
        <svg viewBox="0 0 150 150" className="donut-svg">
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="22"
          />
          {segments.map((seg, idx) =>
            seg.count > 0 ? (
              <circle
                key={seg.key}
                ref={(el) => (circleRefs.current[idx] = el)}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="22"
                strokeDasharray={`${seg.length} ${circumference}`}
                strokeDashoffset={seg.offset}
                transform="rotate(-90 75 75)"
              />
            ) : null
          )}
        </svg>
        <div className="donut-center">
          <strong className="donut-total">
            <AnimatedNumber value={total} />
          </strong>
          <span className="donut-sub">Total</span>
        </div>
      </div>

      <div className="donut-legend">
        {segments.map((seg) => (
          <div key={seg.key} className="donut-legend-row">
            <span className="legend-dot" style={{ backgroundColor: seg.color }} />
            <span>
              {seg.label} — <strong>{seg.count}</strong>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  getRouteNumberIcon,
  getStatusMarkerIcon,
  STATUS_PIN_COLORS,
} from '../utils/leafletIcon';
import { StatusBadge } from '../components/StatusBadge';
import SkeletonCard from '../components/SkeletonCard';
import ErrorRetryBox from '../components/ErrorRetryBox';

const DEFAULT_CENTER = [28.6139, 77.209];

function FitBounds({ complaints }) {
  const map = useMap();
  useEffect(() => {
    if (!complaints || complaints.length === 0) return;
    const points = complaints.map((c) => [c.location.lat, c.location.lng]);
    if (points.length === 1) {
      map.setView(points[0], 15);
    } else {
      map.fitBounds(points, { padding: [40, 40] });
    }
  }, [complaints, map]);
  return null;
}

export default function MapViewPage() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadMap(bypassCache = false) {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/complaints/map', { bypassCache });
      setComplaints(data.complaints || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMap();
  }, []);

  const isWorker = user?.role === 'worker';
  const routePoints = complaints.map((c) => [c.location.lat, c.location.lng]);

  const scopeHint =
    user?.role === 'admin'
      ? 'All reported safety issues across the neighbourhood.'
      : isWorker
      ? 'Day Route Map — your active tasks numbered in priority order.'
      : 'Neighbourhood issues near you (Green = Resolved, Orange = In Progress, Grey = Reported). Helps avoid duplicate reports.';

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <h1 className="page-title">{isWorker ? 'Day Route Map' : 'Safety Map View'}</h1>
          <p className="page-subtitle">{scopeHint}</p>
        </div>
        <span className="role-pill">{complaints.length} Pins</span>
      </div>

      {!isWorker && (
        <div className="card map-legend-bar">
          {Object.entries(STATUS_PIN_COLORS).map(([status, color]) => (
            <div key={status} className="legend-item">
              <span className="legend-dot" style={{ backgroundColor: color }} />
              <span>{status}</span>
            </div>
          ))}
        </div>
      )}

      <ErrorRetryBox message={error} onRetry={() => loadMap(true)} />

      {loading ? (
        <SkeletonCard count={2} />
      ) : (
        <div className="card" style={{ padding: '10px' }}>
          <div className="full-map-box">
            <MapContainer
              center={DEFAULT_CENTER}
              zoom={12}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FitBounds complaints={complaints} />
              {isWorker && routePoints.length > 1 && (
                <Polyline
                  positions={routePoints}
                  pathOptions={{ color: '#14532d', weight: 3, dashArray: '6, 8' }}
                />
              )}
              {complaints.map((item, idx) => (
                <Marker
                  key={item._id}
                  position={[item.location.lat, item.location.lng]}
                  icon={
                    isWorker
                      ? getRouteNumberIcon(idx + 1, item.priority)
                      : getStatusMarkerIcon(item.status)
                  }
                >
                  <Popup>
                    <div className="map-popup">
                      <strong className="map-popup-title">
                        {isWorker ? `#${idx + 1} ` : ''}
                        {item.title}
                      </strong>
                      <div style={{ margin: '6px 0' }}>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="map-popup-cat">{item.category}</p>
                      <Link
                        to={`/complaints/${item._id}`}
                        className="btn btn-primary btn-sm"
                        style={{ color: '#ffffff', width: '100%' }}
                      >
                        View Details
                      </Link>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { defaultMarkerIcon } from '../utils/leafletIcon';

const DEFAULT_CENTER = [28.6139, 77.209]; // Fallback center if GPS is not yet granted

// Helper component to smoothly move map view when GPS position updates
function RecenterMap({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) {
      map.flyTo([position.lat, position.lng], 16, { duration: 0.8 });
    }
  }, [position, map]);
  return null;
}

// Helper component so clicking anywhere on the map moves the pin
function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

/**
 * Zomato/Swiggy-style location picker:
 * 1. Prompts "Allow location?" -> uses browser GPS
 * 2. Places a draggable OpenStreetMap pin so user can adjust the exact spot
 * 3. If GPS is denied, user can click anywhere on the map to place the pin manually
 */
export default function LocationPicker({ location, onChange }) {
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState(
    'Allow location so we can find your street, or click on the map to place the pin.'
  );
  const [flyTarget, setFlyTarget] = useState(null);

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setGeoMessage('Browser GPS is unavailable. Click anywhere on the map to place the pin.');
      return;
    }

    setLocating(true);
    setGeoMessage('Detecting your GPS location...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        onChange(coords);
        setFlyTarget(coords);
        setGeoMessage('Location detected! Drag the pin to adjust the exact spot.');
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoMessage(
            'Location permission denied — no problem! Click on the map or drag the pin manually.'
          );
        } else {
          setGeoMessage(
            'Could not get GPS signal. Please click on the map to place the pin manually.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleMarkerDragEnd(e) {
    const pos = e.target.getLatLng();
    onChange({
      lat: Number(pos.lat.toFixed(6)),
      lng: Number(pos.lng.toFixed(6)),
    });
  }

  function handleMapClick(coords) {
    onChange({
      lat: Number(coords.lat.toFixed(6)),
      lng: Number(coords.lng.toFixed(6)),
    });
  }

  const mapCenter = location ? [location.lat, location.lng] : DEFAULT_CENTER;

  return (
    <div className="location-picker">
      <div className="location-prompt-bar">
        <div>
          <strong>Allow location?</strong>
          <p className="location-hint">{geoMessage}</p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={handleUseCurrentLocation}
          disabled={locating}
        >
          {locating ? 'Locating...' : 'Use My Current Location'}
        </button>
      </div>

      <div className="map-box">
        <MapContainer
          center={mapCenter}
          zoom={location ? 16 : 12}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap position={flyTarget} />
          <MapClickHandler onSelect={handleMapClick} />
          {location && (
            <Marker
              position={[location.lat, location.lng]}
              icon={defaultMarkerIcon}
              draggable={true}
              eventHandlers={{ dragend: handleMarkerDragEnd }}
            />
          )}
        </MapContainer>
      </div>

      <div className="coords-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        {location ? (
          <>
            <span>
              Pinned: <strong>{location.lat}</strong>, <strong>{location.lng}</strong> (drag pin or click map to adjust)
            </span>
            <a
              href={`https://www.google.com/maps?q=${location.lat},${location.lng}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline btn-sm"
            >
              Open in Google Maps
            </a>
          </>
        ) : (
          <span>No pin placed yet. Click "Use My Current Location" or click on the map.</span>
        )}
      </div>
    </div>
  );
}

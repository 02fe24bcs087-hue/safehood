import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import { defaultMarkerIcon } from '../utils/leafletIcon';

/**
 * Compact read-only map pin + "Open in Google Maps" link button.
 */
export default function ComplaintMiniMap({ lat, lng }) {
  const googleMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;

  return (
    <div className="mini-map-wrap">
      <div className="mini-map-box">
        <MapContainer
          center={[lat, lng]}
          zoom={15}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={[lat, lng]} icon={defaultMarkerIcon} />
        </MapContainer>
      </div>
      <div className="mini-map-footer">
        <span className="mini-coords">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noreferrer"
          className="btn btn-outline btn-sm"
        >
          Open in Google Maps
        </a>
      </div>
    </div>
  );
}

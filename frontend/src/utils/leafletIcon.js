import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

export const defaultMarkerIcon = L.icon({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

// Status colours matching Final Prompt Section D & E:
// Reported = Grey, Verified = Blue, In Progress = Orange, Resolved = Green
export const STATUS_PIN_COLORS = {
  Reported: '#64748b',
  Verified: '#2563eb',
  'In Progress': '#ea580c',
  Resolved: '#16a34a',
};

export function getStatusMarkerIcon(status) {
  const color = STATUS_PIN_COLORS[status] || '#64748b';
  return L.divIcon({
    className: 'custom-pin-wrapper',
    html: `<span class="custom-map-pin" style="background-color: ${color};"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  });
}

export function getRouteNumberIcon(orderNumber, priority) {
  const bg =
    priority === 'Urgent' ? '#dc2626' : priority === 'Normal' ? '#ea580c' : '#14532d';
  return L.divIcon({
    className: 'custom-pin-wrapper',
    html: `<span class="route-number-pin" style="background-color: ${bg};">${orderNumber}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

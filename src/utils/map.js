import L from 'leaflet'

// Church location from .env (VITE_CHURCH_LAT / VITE_CHURCH_LNG); falls back to Accra
const lat = parseFloat(import.meta.env.VITE_CHURCH_LAT)
const lng = parseFloat(import.meta.env.VITE_CHURCH_LNG)
export const CHURCH = {
  known: !isNaN(lat) && !isNaN(lng),
  latlng: !isNaN(lat) && !isNaN(lng) ? [lat, lng] : [5.6037, -0.187],
  name: import.meta.env.VITE_CHURCH_NAME || 'Greater Grace Chapel'
}

export const MINISTRY_COLORS = {
  men: '#2563eb',
  women: '#db2777',
  youth: '#f5b40a',
  children: '#16a34a'
}
export const OTHER_COLOR = '#64748b'

export function ministryColor(ministry) {
  return MINISTRY_COLORS[String(ministry || '').toLowerCase()] || OTHER_COLOR
}

export function addBaseLayer(map) {
  return L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map)
}

// Gold "church" pin, drawn with CSS so no image files are needed
export function churchIcon() {
  return L.divIcon({
    className: 'church-pin',
    html: '<i class="bi bi-house-heart-fill"></i>',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -16]
  })
}

// Member data comes from public sign-up forms, so always escape it before
// putting it into popup HTML
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ))
}

export function hasPin(member) {
  return member && member.latitude != null && member.longitude != null &&
    !isNaN(parseFloat(member.latitude)) && !isNaN(parseFloat(member.longitude))
}

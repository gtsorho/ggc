// leaflet.markercluster attaches itself to a global `L`, so expose Leaflet on
// window first. Import Leaflet from this module wherever clustering is needed.
import L from 'leaflet'

window.L = L

export default L

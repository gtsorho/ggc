<template>
  <div class="container-fluid ps-0 mx-0">
    <div class="row py-2 g-3">
      <!-- Map -->
      <div class="col-lg-8">
        <div class="cardBg p-2 position-relative map-card">
          <div v-if="placing" class="placing-banner">
            <i class="bi bi-geo-alt-fill me-1"></i>
            Click the map to place <strong>{{ placing.name }}</strong>
            <button class="btn btn-sm btn-light ms-2" @click="placing = null">Cancel</button>
          </div>
          <div ref="map" class="member-map" :class="{ placing: !!placing }"></div>
        </div>
      </div>

      <!-- Side panel -->
      <div class="col cardBg">
        <div class="d-flex gap-3 mb-3">
          <div class="stat">
            <div class="stat-value">{{ pinnedCount }}</div>
            <div class="stat-label">on the map</div>
          </div>
          <div class="stat">
            <div class="stat-value">{{ members.length - pinnedCount }}</div>
            <div class="stat-label">no pin yet</div>
          </div>
        </div>

        <p class="form-label mb-1">Ministry</p>
        <div class="d-flex flex-wrap gap-2 mb-3">
          <button v-for="m in ministryFilters" :key="m.key" type="button" class="legend-chip"
                  :class="{ off: !activeMinistries.includes(m.key) }" @click="toggleMinistry(m.key)">
            <span class="dot" :style="{ background: m.color }"></span>{{ m.label }}
          </button>
        </div>

        <input v-model="search" type="search" class="form-control form-control-sm mb-2"
               placeholder="Search name, phone or area…">
        <div class="form-check form-switch mb-2">
          <input id="unpinnedOnly" v-model="unpinnedOnly" class="form-check-input" type="checkbox">
          <label class="form-check-label" for="unpinnedOnly">Only show members without a pin</label>
        </div>

        <div class="member-list">
          <div v-for="m in listMembers" :key="m.id" class="member-row" :class="{ active: placing && placing.id === m.id }">
            <span class="dot" :style="{ background: colorFor(m) }"></span>
            <div class="flex-grow-1 min-w-0" role="button" @click="focusMember(m)">
              <div class="fw-semibold text-truncate">{{ m.name }}</div>
              <small class="text-secondary text-truncate d-block">{{ m.location }}</small>
            </div>
            <button class="btn btn-sm btn-link text-decoration-none" :title="hasPin(m) ? 'Move pin' : 'Place on map'"
                    @click="startPlacing(m)">
              <i class="bi" :class="hasPin(m) ? 'bi-arrows-move' : 'bi-geo-alt'"></i>
            </button>
            <button v-if="hasPin(m)" class="btn btn-sm btn-link text-danger" title="Remove pin" @click="removePin(m)">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
          <p v-if="!listMembers.length" class="text-center text-secondary small py-3 mb-0">No members match.</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
// Order matters: leafletCluster sets window.L before the plugin loads
import L from '../utils/leafletCluster'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import {
  CHURCH, MINISTRY_COLORS, OTHER_COLOR, addBaseLayer, churchIcon, escapeHtml, hasPin, ministryColor
} from '../utils/map'
import { loadGroups } from '../utils/groups'

// Filter key for members whose ministry isn't one of the managed ministries
const OTHER_KEY = '__other'

function buildFilters(names) {
  return [
    ...names.map(name => ({ key: name.toLowerCase(), label: name, color: ministryColor(name) })),
    { key: OTHER_KEY, label: 'other', color: OTHER_COLOR }
  ]
}

export default {
  name: 'MemberMap',
  props: { navData: Object },
  data() {
    // Until /api/groups loads, show the four standard ministries
    const ministryFilters = buildFilters(Object.keys(MINISTRY_COLORS))
    return {
      token: null,
      members: [],
      search: '',
      unpinnedOnly: false,
      placing: null,
      ministryFilters,
      activeMinistries: ministryFilters.map(m => m.key)
    }
  },
  computed: {
    auth() {
      return { headers: { Authorization: `Bearer ${this.token}` } }
    },
    pinnedCount() {
      return this.members.filter(hasPin).length
    },
    visibleMembers() {
      return this.members.filter(m => this.activeMinistries.includes(this.ministryKey(m)))
    },
    listMembers() {
      const q = this.search.trim().toLowerCase()
      return this.visibleMembers
        .filter(m => !this.unpinnedOnly || !hasPin(m))
        .filter(m => !q || [m.name, m.phone, m.phone_two, m.location].some(v => String(v || '').toLowerCase().includes(q)))
        .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    }
  },
  watch: {
    activeMinistries() { this.drawMarkers() }
  },
  mounted() {
    this.token = this.getCookie('token')
    this.markers = new Map()

    this.map = L.map(this.$refs.map).setView(CHURCH.latlng, 12)
    addBaseLayer(this.map)
    this.layer = L.markerClusterGroup({
      maxClusterRadius: 45,
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 18,
      iconCreateFunction: cluster => {
        const count = cluster.getChildCount()
        const size = count < 10 ? 34 : count < 50 ? 42 : 50
        return L.divIcon({
          className: 'member-cluster',
          html: `<span>${count}</span>`,
          iconSize: [size, size]
        })
      }
    }).addTo(this.map)
    if (CHURCH.known) {
      L.marker(CHURCH.latlng, { icon: churchIcon(), zIndexOffset: 1000 })
        .bindPopup(`<strong>${escapeHtml(CHURCH.name)}</strong>`)
        .addTo(this.map)
    }
    this.map.on('click', e => this.placePin(e.latlng))

    // Leaflet measures its container once. Re-measure whenever it changes size
    // (scrollbar appearing when the list loads, sidebar collapse, window resize),
    // otherwise tiles render at the old size and drift out of the card.
    this.resizeObserver = new ResizeObserver(() => {
      if (this.map) this.map.invalidateSize({ pan: false })
    })
    this.resizeObserver.observe(this.$refs.map)

    if (this.token) this.loadMembers()
    this.loadMinistries()
  },
  beforeUnmount() {
    if (this.resizeObserver) this.resizeObserver.disconnect()
    if (this.map) this.map.remove()
    this.map = null
  },
  methods: {
    hasPin,
    async loadMinistries() {
      try {
        const groups = await loadGroups()
        const oldKeys = this.ministryFilters.map(f => f.key)
        const filters = buildFilters(groups.ministry)
        // Keep chips the user switched off; new ones start switched on
        this.activeMinistries = filters
          .map(f => f.key)
          .filter(k => !oldKeys.includes(k) || this.activeMinistries.includes(k))
        this.ministryFilters = filters
        this.drawMarkers()
      } catch (error) {
        this.$toast.error(error)
      }
    },
    ministryKey(m) {
      const k = String(m.ministry || '').trim().toLowerCase()
      return this.ministryFilters.some(f => f.key === k && k !== OTHER_KEY) ? k : OTHER_KEY
    },
    colorFor(m) {
      return this.ministryKey(m) === OTHER_KEY ? OTHER_COLOR : ministryColor(m.ministry)
    },
    toggleMinistry(key) {
      this.activeMinistries = this.activeMinistries.includes(key)
        ? this.activeMinistries.filter(k => k !== key)
        : [...this.activeMinistries, key]
    },
    async loadMembers() {
      try {
        const { data } = await axios.get('/api/members/', this.auth)
        this.members = data
        this.drawMarkers(true)
      } catch (error) {
        this.$toast.error(error)
      }
    },

    popupHtml(m) {
      const lat = parseFloat(m.latitude)
      const lng = parseFloat(m.longitude)
      const color = this.colorFor(m)
      const distance = CHURCH.known
        ? `<div class="mp-row"><i class="bi bi-signpost"></i>${(this.map.distance(CHURCH.latlng, [lat, lng]) / 1000).toFixed(1)} km from church</div>`
        : ''
      const phone2 = m.phone_two ? ` / ${escapeHtml(m.phone_two)}` : ''
      const tags = [
        `<span class="mp-tag" style="background:${color}">${escapeHtml(m.ministry)}</span>`,
        m.cell && m.cell !== 'N/A' ? `<span class="mp-tag" style="background:#475569">${escapeHtml(m.cell)}</span>` : '',
        m.department && m.department !== 'N/A' ? `<span class="mp-tag" style="background:#475569">${escapeHtml(m.department)}</span>` : ''
      ].join('')
      const tel = escapeHtml(String(m.phone || '').replace(/[^\d+]/g, ''))
      const portfolio = m.portfolio ? `<span class="mp-portfolio">${escapeHtml(m.portfolio)}</span>` : ''
      const emTel = escapeHtml(String(m.emergency_contact_phone || '').replace(/[^\d+]/g, ''))
      const emergency = (m.emergency_contact_name || m.emergency_contact_phone)
        ? `<div class="mp-section">Emergency contact</div>
           <div class="mp-row"><i class="bi bi-person-heart"></i><span>${escapeHtml(m.emergency_contact_name || '—')}${
             emTel ? ` · <a href="tel:${emTel}">${escapeHtml(m.emergency_contact_phone)}</a>` : ''}</span></div>`
        : ''
      return `
        <div class="member-popup">
          <div class="mp-name">${escapeHtml(m.name)}${portfolio}</div>
          <div class="mp-loc">${escapeHtml(m.location)}</div>
          <div class="mp-row"><i class="bi bi-telephone"></i>${escapeHtml(m.phone)}${phone2}</div>
          ${m.profession ? `<div class="mp-row"><i class="bi bi-briefcase"></i>${escapeHtml(m.profession)}</div>` : ''}
          ${distance}
          ${emergency}
          <div>${tags}</div>
          <div class="mp-actions">
            <a href="tel:${tel}"><i class="bi bi-telephone-outbound me-1"></i>Call</a>
            <a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" rel="noopener">
              <i class="bi bi-sign-turn-right me-1"></i>Directions
            </a>
          </div>
        </div>`
    },

    drawMarkers(fit = false) {
      if (!this.map) return
      this.layer.clearLayers()
      this.markers.clear()
      for (const m of this.visibleMembers) {
        if (!hasPin(m)) continue
        const marker = L.marker([parseFloat(m.latitude), parseFloat(m.longitude)], {
          icon: L.divIcon({
            className: 'member-dot',
            html: `<span style="background:${this.colorFor(m)}"></span>`,
            iconSize: [18, 18],
            iconAnchor: [9, 9],
            popupAnchor: [0, -8]
          })
        })
          .bindTooltip(escapeHtml(m.name), { direction: 'top', offset: [0, -6] })
          .bindPopup(() => this.popupHtml(m), { maxWidth: 260 })
        marker.addTo(this.layer)
        this.markers.set(m.id, marker)
      }
      if (fit && this.layer.getLayers().length) {
        this.map.fitBounds(this.layer.getBounds().pad(0.15), { maxZoom: 15 })
      }
    },

    focusMember(m) {
      const marker = this.markers.get(m.id)
      if (marker) {
        // Zooms/spiderfies the cluster that contains the marker, then opens it
        this.layer.zoomToShowLayer(marker, () => marker.openPopup())
      } else {
        this.startPlacing(m)
      }
    },

    startPlacing(m) {
      this.placing = m
      this.map.closePopup()
    },

    async placePin(latlng) {
      if (!this.placing) return
      const m = this.placing
      this.placing = null
      await this.saveLocation(m, Number(latlng.lat.toFixed(6)), Number(latlng.lng.toFixed(6)))
    },

    async removePin(m) {
      if (!confirm(`Remove ${m.name} from the map?`)) return
      await this.saveLocation(m, null, null)
    },

    async saveLocation(m, latitude, longitude) {
      try {
        await axios.post(`/api/members/location/${m.id}`, { latitude, longitude }, this.auth)
        m.latitude = latitude
        m.longitude = longitude
        this.drawMarkers()
        if (latitude != null) this.focusMember(m)
        this.$toast.success(latitude != null ? `Pinned ${m.name}` : `Removed ${m.name}'s pin`)
      } catch (error) {
        this.$toast.error(error)
      }
    },

    getCookie(cname) {
      const name = cname + '='
      for (let c of document.cookie.split(';')) {
        c = c.trim()
        if (c.indexOf(name) === 0) return c.substring(name.length)
      }
      return ''
    }
  }
}
</script>

<style scoped>
/* Clip map panes during pan/zoom animations so nothing spills past the card */
.map-card { overflow: hidden; }
.member-map {
  width: 100%;
  height: calc(100vh - var(--ggc-topbar-h) - 3rem);
  min-height: 420px;
  border-radius: var(--ggc-radius);
  z-index: 0;
}
.member-map.placing { cursor: crosshair; }
.placing-banner {
  position: absolute;
  top: 1rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 500;
  background: var(--ggc-navy-800);
  color: #fff;
  padding: .45rem .5rem .45rem 1rem;
  border-radius: 999px;
  box-shadow: var(--ggc-shadow-lg);
  font-size: .85rem;
  white-space: nowrap;
}
.stat { flex: 1; background: var(--ggc-surface-2); border-radius: var(--ggc-radius); padding: .6rem .8rem; }
.stat-value { font-size: 1.4rem; font-weight: 700; line-height: 1.1; }
.stat-label { font-size: .75rem; color: var(--ggc-text-2); }
.legend-chip {
  display: inline-flex;
  align-items: center;
  gap: .4rem;
  border: 1px solid var(--ggc-border);
  background: var(--ggc-surface);
  border-radius: 999px;
  padding: .2rem .7rem;
  font-size: .78rem;
  text-transform: capitalize;
  color: var(--ggc-text);
}
.legend-chip.off { opacity: .4; }
.dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; display: inline-block; }
.member-list { max-height: 52vh; overflow-y: auto; }
.member-row {
  display: flex;
  align-items: center;
  gap: .6rem;
  padding: .45rem .25rem;
  border-bottom: 1px solid var(--ggc-border);
}
.member-row:last-child { border-bottom: 0; }
.member-row.active { background: var(--ggc-gold-100); border-radius: 8px; }
.min-w-0 { min-width: 0; }
</style>

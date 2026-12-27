<template>
  <div class="location-picker">
    <div ref="map" class="picker-map"></div>
    <div class="d-flex flex-wrap gap-2 align-items-center mt-2">
      <button type="button" class="btn btn-sm btn-outline-warning" :disabled="locating" @click="useCurrentLocation()">
        <span v-if="locating" class="spinner-border spinner-border-sm me-1"></span>
        <i v-else class="bi bi-crosshair me-1"></i>Use my current location
      </button>
      <button v-if="hasValue" type="button" class="btn btn-sm btn-link text-danger text-decoration-none" @click="clear()">
        Remove pin
      </button>
      <small class="text-secondary ms-auto">
        {{ hasValue ? 'Pin placed — tap elsewhere to move it.' : 'Tap the map where you live.' }}
      </small>
    </div>
    <small v-if="hint" class="d-block mt-1" :class="hintClass">{{ hint }}</small>
  </div>
</template>

<script>
import L from 'leaflet'
import { CHURCH, addBaseLayer, churchIcon } from '../utils/map'

// v-model: { latitude, longitude } (both null when no pin)
export default {
  name: 'locationPicker',
  props: {
    modelValue: { type: Object, default: () => ({ latitude: null, longitude: null }) },
    // At church check-in, GPS gives the church — warn people it's not their home
    atChurch: { type: Boolean, default: false }
  },
  emits: ['update:modelValue'],
  data() {
    return { locating: false, hint: '', hintClass: 'text-secondary' }
  },
  computed: {
    hasValue() {
      return this.modelValue && this.modelValue.latitude != null && this.modelValue.longitude != null
    }
  },
  mounted() {
    this.map = L.map(this.$refs.map, { scrollWheelZoom: false }).setView(CHURCH.latlng, 13)
    addBaseLayer(this.map)
    if (CHURCH.known) {
      L.marker(CHURCH.latlng, { icon: churchIcon(), interactive: false }).addTo(this.map)
    }
    this.map.on('click', e => this.setPin(e.latlng.lat, e.latlng.lng))
    if (this.hasValue) this.placeMarker([this.modelValue.latitude, this.modelValue.longitude], true)
    // Re-measure whenever the container changes size (it may mount inside a
    // container that was hidden a moment ago, or the layout may shift)
    this.resizeObserver = new ResizeObserver(() => {
      if (this.map) this.map.invalidateSize({ pan: false })
    })
    this.resizeObserver.observe(this.$refs.map)
  },
  beforeUnmount() {
    if (this.resizeObserver) this.resizeObserver.disconnect()
    if (this.map) this.map.remove()
    this.map = null
  },
  methods: {
    placeMarker(latlng, pan) {
      if (!this.marker) {
        this.marker = L.circleMarker(latlng, {
          radius: 10, color: '#fff', weight: 3, fillColor: '#dc2626', fillOpacity: 1
        }).addTo(this.map)
      } else {
        this.marker.setLatLng(latlng)
      }
      if (pan) this.map.setView(latlng, Math.max(this.map.getZoom(), 15))
    },
    setPin(lat, lng, pan = false) {
      const latitude = Number(lat.toFixed(6))
      const longitude = Number(lng.toFixed(6))
      this.placeMarker([latitude, longitude], pan)
      this.$emit('update:modelValue', { latitude, longitude })
    },
    clear() {
      if (this.marker) this.marker.remove()
      this.marker = null
      this.hint = ''
      this.$emit('update:modelValue', { latitude: null, longitude: null })
    },
    useCurrentLocation() {
      if (!navigator.geolocation) {
        this.hint = "Your browser can't share location. Tap the map instead."
        this.hintClass = 'text-danger'
        return
      }
      this.locating = true
      navigator.geolocation.getCurrentPosition(
        pos => {
          this.locating = false
          this.setPin(pos.coords.latitude, pos.coords.longitude, true)
          this.hint = this.atChurch
            ? "That's where you are now. If you're at church, tap your home on the map instead."
            : 'Pinned your current location. Tap the map to adjust.'
          this.hintClass = this.atChurch ? 'text-warning-emphasis' : 'text-secondary'
        },
        () => {
          this.locating = false
          this.hint = "Couldn't get your location. Tap the map instead."
          this.hintClass = 'text-danger'
        },
        { enableHighAccuracy: true, timeout: 10000 }
      )
    }
  }
}
</script>

<style scoped>
.picker-map {
  width: 100%;
  overflow: hidden;
  height: 240px;
  border-radius: var(--ggc-radius);
  border: 1px solid var(--ggc-border);
  z-index: 0;
}
</style>

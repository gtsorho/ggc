<template>
  <div class="container-fluid ps-0 mx-0">
    <div class="row py-2 g-3">
      <!-- Left: create + list sessions -->
      <div class="col-lg-7">
        <form class="row cardBg mx-0" @submit.prevent="createSession()">
          <div class="col-md-6">
            <label for="title" class="form-label">Service</label>
            <input id="title" v-model.trim="newSession.title" type="text" class="form-control form-control-sm"
                   placeholder="Sunday Service" required>
          </div>
          <div class="col-md-4">
            <label for="date" class="form-label">Date</label>
            <input id="date" v-model="newSession.date" type="date" class="form-control form-control-sm" required>
          </div>
          <div class="col-md-2 d-flex align-items-end">
            <button class="btn btn-sm btn-warning w-100" type="submit" :disabled="saving">Create</button>
          </div>
        </form>

        <div class="table-responsive mt-3 cardBg" style="max-height:70vh">
          <table class="w-100 table-hover" style="font-size:14px">
            <thead>
              <tr>
                <th>Service</th>
                <th>Date</th>
                <th class="text-center">Attendees</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!sessions.length">
                <td colspan="5" class="text-center text-secondary py-4">
                  No sessions yet. Create one above to get a check-in QR code.
                </td>
              </tr>
              <tr v-for="s in sessions" :key="s.id" :class="{ 'row-selected': selected && selected.id === s.id }"
                  style="cursor:pointer" @click="selectSession(s)">
                <td class="fw-semibold">{{ s.title }}</td>
                <td>{{ formatDate(s.date) }}</td>
                <td class="text-center">{{ s.attendees }}</td>
                <td>
                  <span v-if="s.accepting && s.open_until" class="chip chip-success" :title="`Extra time until ${formatTime(s.open_until)}`">Accepting until {{ formatTime(s.open_until) }}</span>
                  <span v-else-if="s.accepting" class="chip chip-success">Accepting</span>
                  <span v-else-if="s.is_open" class="chip chip-warning">Not today</span>
                  <span v-else class="chip chip-danger">Closed</span>
                </td>
                <td class="text-end">
                  <button class="btn btn-outline-danger btn-sm m-1" title="Delete session"
                          @click.stop="deleteSession(s)"><i class="bi bi-trash3"></i></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Missed-services follow-up SMS -->
        <div class="cardBg mt-3 p-3 p-md-4">
          <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-1">
            <h2 class="h6 mb-0"><i class="bi bi-chat-heart me-1"></i>Missed-services follow-up</h2>
            <div class="form-check form-switch mb-0">
              <input id="followupEnabled" v-model="followup.enabled" class="form-check-input" type="checkbox">
              <label class="form-check-label" for="followupEnabled">{{ followup.enabled ? 'Enabled' : 'Disabled' }}</label>
            </div>
          </div>
          <p class="small text-secondary mb-3">
            When enabled, an SMS goes out automatically after a session is closed (and on hourly checks) to members
            who missed the last services in a row — once per absence streak.
          </p>

          <form class="row g-2 align-items-end" @submit.prevent="saveFollowup()">
            <div class="col-sm-5">
              <label for="missedCount" class="form-label small mb-1">Send after missing</label>
              <div class="input-group input-group-sm">
                <input id="missedCount" v-model.number="followup.missed_count" type="number" min="1" max="10" step="1"
                       class="form-control" required>
                <span class="input-group-text">services in a row</span>
              </div>
            </div>
            <div class="col-sm-5">
              <label for="followupTemplate" class="form-label small mb-1 d-flex justify-content-between">
                <span>Message template</span>
                <router-link :to="{ name: 'templates' }" class="text-decoration-none">Manage</router-link>
              </label>
              <select id="followupTemplate" v-model="followup.messageTemplateId" class="form-select form-select-sm">
                <option :value="null">— Choose a template —</option>
                <option v-for="t in templates" :key="t.id" :value="t.id">{{ t.title }}</option>
              </select>
            </div>
            <div class="col-sm-2">
              <button class="btn btn-sm btn-warning w-100" type="submit" :disabled="followupSaving">Save</button>
            </div>
          </form>

          <div v-if="followupTemplate" class="sms-preview mt-2">
            <small class="text-secondary d-block mb-1">
              Preview for {{ sampleMember.name }} · {{ followupPreviewParts }} SMS part{{ followupPreviewParts === 1 ? '' : 's' }}
            </small>
            {{ followupPreviewText }}
          </div>

          <hr>

          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <div>
              <h3 class="h6 mb-0">Would be messaged now ({{ toMessage.length }})</h3>
              <small class="text-secondary">
                Last run: {{ followup.last_run_at ? formatDateTime(followup.last_run_at) : 'never' }}
                <span v-if="followupPreview.counted.length">
                  · Counting {{ followupPreview.counted.map(s => `${s.title} (${formatShortDate(s.date)})`).join(', ') }}
                </span>
              </small>
            </div>
            <div class="d-flex gap-2">
              <button class="btn btn-sm btn-outline-secondary" :disabled="previewLoading" @click="loadFollowupPreview()">
                <i class="bi bi-arrow-clockwise"></i> Preview
              </button>
              <button class="btn btn-sm btn-warning" :disabled="followupRunning || !toMessage.length" @click="runFollowup()">
                <span v-if="followupRunning" class="spinner-border spinner-border-sm me-1"></span>
                <i v-else class="bi bi-send me-1"></i>Send now
              </button>
            </div>
          </div>

          <p v-if="followupPreview.counted.length < followup.missed_count" class="small text-secondary mb-2">
            Not enough past services yet: {{ followupPreview.counted.length }} of {{ followup.missed_count }} counted.
          </p>
          <div v-else-if="!followupPreview.absentees.length" class="small text-secondary mb-2">
            Everyone attended at least one of the last {{ followup.missed_count }} services.
          </div>
          <div v-else class="followup-list mb-2">
            <div v-for="a in followupPreview.absentees" :key="a.id" class="attendee">
              <div>
                <div class="fw-semibold">{{ a.name }}</div>
                <small class="text-secondary">
                  {{ a.phone || 'No phone' }}
                  <span v-if="a.ministry"> · {{ a.ministry }}</span>
                  · Last attended: {{ a.lastAttended ? formatShortDate(a.lastAttended) : 'never' }}
                </small>
              </div>
              <span v-if="a.alreadyAlerted" class="chip chip-info">Already messaged</span>
              <span v-else-if="!a.phone" class="chip chip-warning">No phone</span>
              <span v-else class="chip chip-success">Will message</span>
            </div>
          </div>

          <button class="btn btn-sm btn-link text-decoration-none px-0" @click="toggleHistory()">
            <i :class="showHistory ? 'bi bi-chevron-up' : 'bi bi-chevron-down'"></i>
            {{ showHistory ? 'Hide' : 'Show' }} history
          </button>
          <div v-if="showHistory" class="followup-list">
            <p v-if="!history.length" class="text-center text-secondary small py-2 mb-0">No follow-up messages yet.</p>
            <div v-for="h in history" :key="h.id" class="attendee">
              <div>
                <div class="fw-semibold">{{ h.member ? h.member.name : 'Deleted member' }}</div>
                <small class="text-secondary">
                  {{ formatDateTime(h.createdAt) }} · missed {{ h.missed }}
                  <span v-if="h.member && h.member.phone"> · {{ h.member.phone }}</span>
                </small>
                <small v-if="h.error" class="d-block text-danger">{{ h.error }}</small>
              </div>
              <span :class="['chip', { sent: 'chip-success', failed: 'chip-danger', skipped: 'chip-warning' }[h.status]]">
                {{ h.status }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: selected session -->
      <div class="col cardBg">
        <div v-if="!selected" class="text-center text-secondary py-5">
          <i class="bi bi-qr-code fs-1 d-block mb-2"></i>
          Select a session to show its check-in QR code.
        </div>

        <div v-else>
          <div class="d-flex justify-content-between align-items-start mb-2">
            <div>
              <h2 class="h5 mb-0">{{ selected.title }}</h2>
              <small class="text-secondary">{{ formatDate(selected.date) }}</small>
            </div>
            <div class="form-check form-switch">
              <input id="openSwitch" class="form-check-input" type="checkbox" :checked="selected.is_open"
                     @change="toggleSession()">
              <label class="form-check-label" for="openSwitch">{{ selected.is_open ? 'Open' : 'Closed' }}</label>
            </div>
          </div>

          <!-- Extra check-in time (e.g. the day after a service) -->
          <div v-if="selected.accepting && selected.open_until" class="extend-box ok">
            <div class="flex-grow-1">
              <i class="bi bi-hourglass-split me-1"></i>
              Accepting check-ins until <strong>{{ formatTime(selected.open_until) }}</strong>
              <span class="text-secondary">({{ timeLeft(selected.open_until) }} left)</span>
            </div>
            <div class="d-flex gap-1 flex-wrap">
              <button class="btn btn-sm btn-outline-success" :disabled="extending" @click="extend(1, true)">+1 hour</button>
              <button class="btn btn-sm btn-outline-danger" :disabled="extending" @click="extend(0)">Stop now</button>
            </div>
          </div>
          <div v-else-if="!selected.accepting" class="extend-box">
            <div class="flex-grow-1 small">
              <template v-if="selected.is_open">Check-in only works on the session's date ({{ formatDate(selected.date) }}).</template>
              <template v-else>Check-ins are closed for this session.</template>
              Need more time?
            </div>
            <div class="input-group input-group-sm extend-controls">
              <span class="input-group-text">Accept for</span>
              <select v-model.number="extendHours" class="form-select" aria-label="Hours">
                <option v-for="h in [1, 2, 3, 4, 6, 8, 12, 24]" :key="h" :value="h">{{ h }} hour{{ h > 1 ? 's' : '' }}</option>
              </select>
              <button class="btn btn-success" :disabled="extending" @click="extend(extendHours)">
                <span v-if="extending" class="spinner-border spinner-border-sm me-1"></span>Open
              </button>
            </div>
          </div>

          <div class="text-center">
            <img v-if="qrDataUrl" :src="qrDataUrl" alt="Check-in QR code" class="qr-img">
            <p class="small text-secondary text-break mb-2">{{ checkinUrl }}</p>
          </div>

          <div class="d-flex flex-wrap gap-2 justify-content-center mb-3">
            <button class="btn btn-sm btn-warning" @click="fullscreen = true">
              <i class="bi bi-display me-1"></i>Display
            </button>
            <a class="btn btn-sm btn-outline-warning" :href="qrDataUrl" :download="downloadName">
              <i class="bi bi-download me-1"></i>Download
            </a>
            <button class="btn btn-sm btn-outline-warning" @click="copyLink()">
              <i class="bi bi-link-45deg me-1"></i>{{ copied ? 'Copied' : 'Copy link' }}
            </button>
            <button class="btn btn-sm btn-outline-danger" title="Invalidate the current QR code and make a new one"
                    @click="regenerate()">
              <i class="bi bi-arrow-repeat me-1"></i>New code
            </button>
          </div>

          <hr>

          <div class="d-flex justify-content-between align-items-center mb-2">
            <h3 class="h6 mb-0">Checked in ({{ attendees.length }})</h3>
            <div class="d-flex align-items-center">
              <button class="btn btn-sm btn-outline-warning" @click="openRoster()">
                <i class="bi bi-card-checklist me-1"></i>Take attendance
              </button>
              <button class="btn btn-sm btn-link text-decoration-none" @click="loadAttendees()">
                <i class="bi bi-arrow-clockwise"></i> Refresh
              </button>
            </div>
          </div>

          <form class="d-flex gap-2 mb-2" @submit.prevent="markManually()">
            <input v-model="manualName" list="memberList" class="form-control form-control-sm"
                   placeholder="Mark a member present by name…">
            <datalist id="memberList">
              <option v-for="m in members" :key="m.id" :value="`${m.name} (${m.phone})`"></option>
            </datalist>
            <button class="btn btn-sm btn-outline-warning" type="submit" :disabled="!manualName">Add</button>
          </form>

          <div class="attendee-list">
            <div v-for="a in attendees" :key="a.id" class="attendee">
              <div>
                <div class="fw-semibold">{{ a.member ? a.member.name : 'Deleted member' }}</div>
                <small class="text-secondary">
                  {{ formatTime(a.createdAt) }} · {{ methodLabel(a.method) }}
                  <span v-if="a.member && a.member.ministry"> · {{ a.member.ministry }}</span>
                </small>
              </div>
              <button class="btn btn-sm btn-link text-danger" title="Remove" @click="removeAttendee(a)">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <p v-if="!attendees.length" class="text-center text-secondary small py-3 mb-0">No one has checked in yet.</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Full-screen QR for a projector / TV at the entrance -->
    <div v-if="fullscreen && selected" class="qr-fullscreen" @click="fullscreen = false">
      <h1>{{ selected.title }}</h1>
      <p>Scan to check in</p>
      <img :src="qrDataUrl" alt="Check-in QR code">
      <small>Tap anywhere to close</small>
    </div>

    <!-- Manual roster: take attendance without the QR code -->
    <div v-if="rosterOpen && selected" class="roster-backdrop" @click.self="closeRoster()">
      <div class="roster-panel" role="dialog" aria-modal="true" aria-labelledby="rosterTitle">
        <div class="roster-head">
          <div class="d-flex justify-content-between align-items-start gap-2">
            <div>
              <h2 id="rosterTitle" class="h5 mb-0">Take attendance</h2>
              <small class="text-secondary">{{ selected.title }} · {{ formatDate(selected.date) }}</small>
            </div>
            <button class="btn btn-sm btn-outline-secondary" title="Close" @click="closeRoster()">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>

          <div class="d-flex justify-content-between align-items-center mt-2">
            <span class="fw-semibold">
              <span class="text-success">{{ presentCount }}</span> of {{ roster.length }} present
              <small v-if="filteredRoster.length !== roster.length" class="text-secondary fw-normal">
                · {{ shownPresentCount }} of {{ filteredRoster.length }} shown
              </small>
            </span>
            <button class="btn btn-sm btn-link text-decoration-none" :disabled="rosterLoading" @click="loadRoster()">
              <i class="bi bi-arrow-clockwise"></i>
            </button>
          </div>

          <div class="row g-2 mt-1">
            <div class="col-12 col-md-6">
              <input v-model="rosterSearch" type="search" class="form-control form-control-sm"
                     placeholder="Search name or phone…">
            </div>
            <div class="col-6 col-md-3">
              <select v-model="rosterMinistry" class="form-select form-select-sm" aria-label="Ministry">
                <option value="">All ministries</option>
                <option v-for="m in rosterMinistries" :key="m" :value="m">{{ m }}</option>
              </select>
            </div>
            <div class="col-6 col-md-3">
              <select v-model="rosterCell" class="form-select form-select-sm" aria-label="Cell">
                <option value="">All cells</option>
                <option v-for="c in rosterCells" :key="c" :value="c">{{ c }}</option>
              </select>
            </div>
          </div>

          <div class="d-flex flex-wrap gap-2 mt-2">
            <button class="btn btn-sm btn-success" :disabled="rosterBulkBusy || !filteredRoster.length" @click="bulkMark(true)">
              <i class="bi bi-check2-all me-1"></i>Mark all shown present
            </button>
            <button class="btn btn-sm btn-outline-danger" :disabled="rosterBulkBusy || !filteredRoster.length" @click="bulkMark(false)">
              <i class="bi bi-x-circle me-1"></i>Clear all shown
            </button>
          </div>
        </div>

        <div class="roster-body">
          <div v-if="rosterLoading && !roster.length" class="text-center text-secondary py-5">
            <span class="spinner-border spinner-border-sm me-2"></span>Loading members…
          </div>
          <p v-else-if="!filteredRoster.length" class="text-center text-secondary py-5 mb-0">No members match.</p>
          <label v-for="m in filteredRoster" :key="m.id" class="roster-row" :class="{ present: m.present }"
                 :for="`roster-${m.id}`">
            <div class="min-w-0">
              <div class="fw-semibold text-truncate">{{ m.name }}</div>
              <small class="text-secondary">
                {{ m.phone }}
                <span v-if="m.ministry"> · {{ m.ministry }}</span>
                <span v-if="m.cell"> · {{ m.cell }}</span>
                <span v-if="m.present && m.method && m.method !== 'manual'"> · {{ methodLabel(m.method) }}</span>
              </small>
            </div>
            <div class="form-check form-switch mb-0 ms-2">
              <input :id="`roster-${m.id}`" class="form-check-input roster-switch" type="checkbox" role="switch"
                     :checked="m.present" :disabled="rosterPending[m.id]" @change="toggleRosterMember(m)">
            </div>
          </label>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import QRCode from 'qrcode'
import { renderTemplate, SAMPLE_MEMBER, smsParts } from '../utils/messageTemplate'

export default {
  name: 'Attendance',
  props: { navData: Object },
  data() {
    return {
      extendHours: 2,
      extending: false,
      token: null,
      sessions: [],
      selected: null,
      attendees: [],
      members: [],
      qrDataUrl: '',
      fullscreen: false,
      copied: false,
      manualName: '',
      saving: false,
      refreshTimer: null,
      newSession: this.emptySession(),

      // Manual roster
      rosterOpen: false,
      roster: [],
      rosterLoading: false,
      rosterSearch: '',
      rosterMinistry: '',
      rosterCell: '',
      rosterPending: {},
      rosterBulkBusy: false,
      rosterSyncTimer: null,

      // Missed-services follow-up
      followup: { enabled: false, missed_count: 3, messageTemplateId: null, last_run_at: null },
      templates: [],
      followupSaving: false,
      followupRunning: false,
      followupPreview: { counted: [], absentees: [] },
      previewLoading: false,
      showHistory: false,
      history: [],
      sampleMember: SAMPLE_MEMBER
    }
  },
  computed: {
    rosterMinistries() {
      return [...new Set(this.roster.map(m => m.ministry).filter(Boolean))].sort()
    },
    rosterCells() {
      return [...new Set(this.roster.map(m => m.cell).filter(Boolean))].sort()
    },
    filteredRoster() {
      const q = this.rosterSearch.trim().toLowerCase()
      const digits = q.replace(/\D/g, '')
      return this.roster.filter(m =>
        (!this.rosterMinistry || m.ministry === this.rosterMinistry) &&
        (!this.rosterCell || m.cell === this.rosterCell) &&
        (!q || String(m.name || '').toLowerCase().includes(q) ||
          (digits.length >= 3 && String(m.phone || '').replace(/\D/g, '').includes(digits)))
      )
    },
    presentCount() {
      return this.roster.filter(m => m.present).length
    },
    shownPresentCount() {
      return this.filteredRoster.filter(m => m.present).length
    },
    followupTemplate() {
      return this.templates.find(t => t.id === this.followup.messageTemplateId) || null
    },
    followupPreviewText() {
      return this.followupTemplate ? renderTemplate(this.followupTemplate.body, SAMPLE_MEMBER) : ''
    },
    followupPreviewParts() {
      return smsParts(this.followupPreviewText)
    },
    toMessage() {
      return this.followupPreview.absentees.filter(a => !a.alreadyAlerted)
    },
    checkinUrl() {
      return this.selected ? `${window.location.origin}/checkin?s=${this.selected.code}` : ''
    },
    downloadName() {
      return this.selected ? `checkin-${this.selected.date}-${this.selected.title.replace(/\s+/g, '-')}.png` : 'checkin.png'
    },
    auth() {
      return { headers: { Authorization: `Bearer ${this.token}` } }
    }
  },
  mounted() {
    this.token = this.getCookie('token')
    if (!this.token) return
    this.loadSessions()
    axios.get('/api/members/', this.auth).then(r => { this.members = r.data }).catch(() => {})
    // Keep the attendee list live while the page is open
    this.refreshTimer = setInterval(() => { if (this.selected) this.loadAttendees(true) }, 15000)
    this.loadFollowup()
    window.addEventListener('keydown', this.onKeydown)
  },
  beforeUnmount() {
    clearInterval(this.refreshTimer)
    clearTimeout(this.rosterSyncTimer)
    window.removeEventListener('keydown', this.onKeydown)
  },
  methods: {
    today() {
      const d = new Date()
      const pad = n => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    },
    formatDate(d) {
      return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    },
    formatTime(t) {
      return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    },
    methodLabel(m) {
      return { device: 'Saved phone', phone: 'Phone number', new_member: 'New member', manual: 'Added by admin' }[m] || m
    },
    emptySession() {
      return { title: 'Sunday Service', date: this.today() }
    },

    async loadSessions() {
      try {
        const { data } = await axios.get('/api/attendance/sessions', this.auth)
        this.sessions = data
        if (this.selected) {
          const fresh = data.find(s => s.id === this.selected.id)
          if (fresh) this.selected = fresh
          else this.selected = null
        }
      } catch (error) {
        this.$toast.error(error)
      }
    },
    async createSession() {
      this.saving = true
      try {
        const { data } = await axios.post('/api/attendance/sessions', this.newSession, this.auth)
        this.$toast.success('Session created')
        this.newSession = this.emptySession()
        await this.loadSessions()
        const created = this.sessions.find(s => s.id === data.id)
        if (created) this.selectSession(created)
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.saving = false
      }
    },
    async selectSession(s) {
      this.selected = s
      this.copied = false
      await this.renderQr()
      this.loadAttendees()
    },
    async renderQr() {
      this.qrDataUrl = this.selected
        ? await QRCode.toDataURL(this.checkinUrl, { width: 800, margin: 2, errorCorrectionLevel: 'M' })
        : ''
    },
    async loadAttendees(silent = false) {
      if (!this.selected) return
      try {
        const { data } = await axios.get(`/api/attendance/sessions/${this.selected.id}/attendees`, this.auth)
        this.attendees = data
        const row = this.sessions.find(s => s.id === this.selected.id)
        if (row) row.attendees = data.length
      } catch (error) {
        if (!silent) console.error(error)
      }
    },
    // Keep accepting check-ins for a few more hours (hours = 0 stops now)
    async extend(hours, add = false) {
      if (this.extending) return
      this.extending = true
      try {
        await axios.post(`/api/attendance/sessions/${this.selected.id}/extend`, { hours, add }, this.auth)
        this.$toast.success(hours === 0 ? 'Check-ins stopped' : add ? `Added ${hours} hour${hours > 1 ? 's' : ''}` : `Accepting check-ins for ${hours} hour${hours > 1 ? 's' : ''}`)
        await this.loadSessions()
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.extending = false
      }
    },
    formatTime(iso) {
      const d = new Date(iso)
      if (isNaN(d)) return ''
      const sameDay = d.toDateString() === new Date().toDateString()
      return d.toLocaleString('en-GB', sameDay ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'short', hour: '2-digit', minute: '2-digit' })
    },
    timeLeft(iso) {
      const mins = Math.max(0, Math.round((new Date(iso) - Date.now()) / 60000))
      return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`
    },
    async toggleSession() {
      const wasOpen = this.selected.is_open
      try {
        await axios.post(`/api/attendance/sessions/${this.selected.id}/toggle`, {}, this.auth)
        this.$toast.success(wasOpen ? 'Session closed' : 'Session opened')
        await this.loadSessions()
      } catch (error) {
        this.$toast.error(error)
      }
    },
    async regenerate() {
      if (!confirm('Create a new QR code? The current one will stop working immediately.')) return
      try {
        await axios.post(`/api/attendance/sessions/${this.selected.id}/regenerate`, {}, this.auth)
        await this.loadSessions()
        await this.renderQr()
        this.$toast.success('New QR code created')
      } catch (error) {
        this.$toast.error(error)
      }
    },
    async deleteSession(s) {
      if (!confirm(`Delete "${s.title}" and its ${s.attendees} attendance record(s)?`)) return
      try {
        await axios.get(`/api/attendance/sessions/${s.id}/delete`, this.auth)
        if (this.selected && this.selected.id === s.id) this.selected = null
        this.$toast.success('Session deleted')
        await this.loadSessions()
      } catch (error) {
        this.$toast.error(error)
      }
    },
    async markManually() {
      const member = this.members.find(m => `${m.name} (${m.phone})` === this.manualName)
      if (!member) return this.$toast.error('Pick a member from the list.')
      try {
        await axios.post(`/api/attendance/sessions/${this.selected.id}/mark`, { memberId: member.id }, this.auth)
        this.manualName = ''
        this.$toast.success(`${member.name} marked present`)
        this.loadAttendees()
      } catch (error) {
        this.$toast.error(error)
      }
    },
    async removeAttendee(a) {
      if (!confirm(`Remove ${a.member ? a.member.name : 'this record'} from this session?`)) return
      try {
        await axios.get(`/api/attendance/attendees/${a.id}/delete`, this.auth)
        this.$toast.success('Attendee removed')
        this.loadAttendees()
      } catch (error) {
        this.$toast.error(error)
      }
    },
    formatShortDate(d) {
      return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    },
    formatDateTime(t) {
      return new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    },
    onKeydown(e) {
      if (e.key === 'Escape' && this.rosterOpen) this.closeRoster()
    },

    // ---------- manual roster ----------
    openRoster() {
      this.rosterOpen = true
      this.rosterSearch = ''
      this.rosterMinistry = ''
      this.rosterCell = ''
      this.roster = []
      this.loadRoster()
    },
    closeRoster() {
      this.rosterOpen = false
      this.loadAttendees(true)
    },
    async loadRoster() {
      if (!this.selected) return
      this.rosterLoading = true
      try {
        const { data } = await axios.get(`/api/attendance/sessions/${this.selected.id}/roster`, this.auth)
        this.roster = data
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.rosterLoading = false
      }
    },
    // Refresh the side-panel attendee list shortly after a burst of changes
    syncAttendeesSoon() {
      clearTimeout(this.rosterSyncTimer)
      this.rosterSyncTimer = setTimeout(() => this.loadAttendees(true), 600)
    },
    async toggleRosterMember(m) {
      const present = !m.present
      const prevMethod = m.method
      m.present = present
      m.method = present ? 'manual' : null
      this.rosterPending = { ...this.rosterPending, [m.id]: true }
      try {
        await axios.post(`/api/attendance/sessions/${this.selected.id}/roster`, { memberIds: [m.id], present }, this.auth)
        this.syncAttendeesSoon()
      } catch (error) {
        m.present = !present
        m.method = prevMethod
        this.$toast.error(error)
      } finally {
        const rest = { ...this.rosterPending }
        delete rest[m.id]
        this.rosterPending = rest
      }
    },
    async bulkMark(present) {
      const targets = this.filteredRoster.filter(m => m.present !== present)
      if (!targets.length) {
        return this.$toast.success(present ? 'Everyone shown is already present' : 'No one shown is marked present')
      }
      const msg = present
        ? `Mark ${targets.length} member${targets.length === 1 ? '' : 's'} present?`
        : `Remove ${targets.length} member${targets.length === 1 ? '' : 's'} from this session's attendance?`
      if (!confirm(msg)) return

      const previous = targets.map(m => ({ m, present: m.present, method: m.method }))
      targets.forEach(m => { m.present = present; m.method = present ? 'manual' : null })
      this.rosterBulkBusy = true
      try {
        const { data } = await axios.post(`/api/attendance/sessions/${this.selected.id}/roster`,
          { memberIds: targets.map(m => m.id), present }, this.auth)
        this.$toast.success(present ? `${data.changed} marked present` : `${data.changed} removed`)
        this.loadAttendees(true)
      } catch (error) {
        previous.forEach(p => { p.m.present = p.present; p.m.method = p.method })
        this.$toast.error(error)
      } finally {
        this.rosterBulkBusy = false
      }
    },

    // ---------- missed-services follow-up ----------
    async loadFollowup() {
      try {
        const [cfg, tpl] = await Promise.all([
          axios.get('/api/attendance/followup', this.auth),
          axios.get('/api/templates', this.auth).catch(() => ({ data: [] }))
        ])
        this.followup = cfg.data
        this.templates = tpl.data
      } catch (error) {
        this.$toast.error(error)
      }
      this.loadFollowupPreview(true)
    },
    async saveFollowup() {
      const n = Number(this.followup.missed_count)
      if (!Number.isInteger(n) || n < 1 || n > 10) return this.$toast.error('Number of services must be a whole number from 1 to 10')
      if (this.followup.enabled && !this.followup.messageTemplateId) return this.$toast.error('Choose a message template before enabling')
      this.followupSaving = true
      try {
        const { data } = await axios.post('/api/attendance/followup', {
          enabled: this.followup.enabled,
          missed_count: n,
          messageTemplateId: this.followup.messageTemplateId
        }, this.auth)
        this.followup = data
        this.$toast.success(data.enabled ? 'Follow-up saved and enabled' : 'Follow-up saved (disabled)')
        this.loadFollowupPreview(true)
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.followupSaving = false
      }
    },
    async loadFollowupPreview(silent = false) {
      this.previewLoading = true
      try {
        const { data } = await axios.get('/api/attendance/followup/preview', this.auth)
        this.followupPreview = data
      } catch (error) {
        if (!silent) this.$toast.error(error)
      } finally {
        this.previewLoading = false
      }
    },
    async runFollowup() {
      if (!this.followup.messageTemplateId) return this.$toast.error('Choose a message template and save first')
      await this.loadFollowupPreview(true)
      const count = this.toMessage.length
      if (!count) return this.$toast.success('No one needs a follow-up message right now')
      const noPhone = this.toMessage.filter(a => !a.phone).length
      const tplName = this.followupTemplate ? `"${this.followupTemplate.title}"` : 'the saved template'
      const extra = noPhone ? ` (${noPhone} without a phone number will be skipped)` : ''
      if (!confirm(`Send ${tplName} to ${count} member${count === 1 ? '' : 's'} now${extra}?`)) return
      this.followupRunning = true
      try {
        const { data } = await axios.post('/api/attendance/followup/run', {}, this.auth)
        const parts = [`${data.sent} sent`]
        if (data.failed) parts.push(`${data.failed} failed`)
        if (data.skipped) parts.push(`${data.skipped} skipped`)
        if (data.failed) this.$toast.error(`Follow-up: ${parts.join(', ')} — see history for details`)
        else this.$toast.success(`Follow-up: ${parts.join(', ')}`)
        const cfg = await axios.get('/api/attendance/followup', this.auth)
        this.followup = cfg.data
        this.loadFollowupPreview(true)
        if (this.showHistory || data.failed) { this.showHistory = true; this.loadHistory() }
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.followupRunning = false
      }
    },
    toggleHistory() {
      this.showHistory = !this.showHistory
      if (this.showHistory) this.loadHistory()
    },
    async loadHistory() {
      try {
        const { data } = await axios.get('/api/attendance/followup/history', this.auth)
        this.history = data
      } catch (error) {
        this.$toast.error(error)
      }
    },

    async copyLink() {
      try {
        await navigator.clipboard.writeText(this.checkinUrl)
        this.copied = true
        setTimeout(() => { this.copied = false }, 2000)
      } catch {
        prompt('Copy this link:', this.checkinUrl)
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
.extend-box {
  display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .75rem;
  margin-bottom: .75rem; padding: .6rem .75rem; border-radius: 10px;
  background: #fff8e6; border: 1px solid #f7e2a8; font-size: .85rem;
}
.extend-box.ok { background: #ecfdf3; border-color: #b7ebc8; }
.extend-controls { width: auto; flex-wrap: nowrap; }
.extend-controls .form-select { max-width: 7.5rem; }
.qr-img {
  width: 100%;
  max-width: 280px;
  border: 1px solid var(--ggc-border);
  border-radius: var(--ggc-radius);
  margin-bottom: .5rem;
}
.row-selected { background: var(--ggc-gold-100); }
.attendee-list { max-height: 40vh; overflow-y: auto; }
.attendee {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: .5rem .25rem;
  border-bottom: 1px solid var(--ggc-border);
}
.attendee:last-child { border-bottom: 0; }
.qr-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  text-align: center;
  cursor: pointer;
}
.qr-fullscreen h1 { font-size: clamp(1.5rem, 4vw, 3rem); margin-bottom: .25rem; }
.qr-fullscreen p { font-size: clamp(1rem, 2.5vw, 1.75rem); color: var(--ggc-text-2); }
.qr-fullscreen img { width: min(70vh, 85vw); height: auto; }
.qr-fullscreen small { color: var(--ggc-text-3); margin-top: 1rem; }

/* Follow-up card */
.sms-preview {
  background: var(--ggc-surface-2);
  border: 1px solid var(--ggc-border);
  border-radius: var(--ggc-radius-sm);
  padding: .5rem .75rem;
  font-size: 14px;
  white-space: pre-wrap;
}
.followup-list { max-height: 35vh; overflow-y: auto; }

/* Manual roster */
.roster-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1990;
  background: rgba(15, 23, 42, .45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.roster-panel {
  background: var(--ggc-surface);
  border-radius: var(--ggc-radius-lg);
  box-shadow: var(--ggc-shadow-lg);
  width: min(760px, 100%);
  height: min(90vh, 900px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.roster-head {
  padding: 1rem;
  border-bottom: 1px solid var(--ggc-border);
}
.roster-body {
  flex: 1;
  overflow-y: auto;
  padding: .25rem 1rem 1rem;
}
.roster-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: .6rem .5rem;
  border-bottom: 1px solid var(--ggc-border);
  cursor: pointer;
  margin: 0;
}
.roster-row.present { background: var(--ggc-success-soft); }
.roster-row .min-w-0 { min-width: 0; }
.roster-switch { width: 2.75em; height: 1.4em; cursor: pointer; }
@media (max-width: 576px) {
  .roster-backdrop { padding: 0; }
  .roster-panel { width: 100%; height: 100%; border-radius: 0; }
}
</style>

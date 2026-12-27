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
                  <span v-if="s.accepting" class="chip chip-success">Accepting</span>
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

          <div v-if="selected.is_open && !selected.accepting" class="alert alert-warning small py-2">
            Check-in only works on the session's date ({{ formatDate(selected.date) }}).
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
            <button class="btn btn-sm btn-link text-decoration-none" @click="loadAttendees()">
              <i class="bi bi-arrow-clockwise"></i> Refresh
            </button>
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
  </div>
</template>

<script>
import axios from 'axios'
import QRCode from 'qrcode'

export default {
  name: 'Attendance',
  props: { navData: Object },
  data() {
    return {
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
      newSession: this.emptySession()
    }
  },
  computed: {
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
  },
  beforeUnmount() {
    clearInterval(this.refreshTimer)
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
</style>

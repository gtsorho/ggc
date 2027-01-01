<template>
  <div class="public-page">
    <header class="public-header">
      <div class="inner">
        <img src="../assets/logo.png" alt="GGC logo">
        <div>
          <h5>Greater Grace Chapel</h5>
          <small>Assemblies of God</small>
        </div>
      </div>
    </header>

    <div class="public-body checkin">
      <!-- Loading -->
      <div v-if="step === 'loading'" class="cardBg p-4 text-center">
        <div class="spinner-border text-warning mb-3" role="status"></div>
        <p class="mb-0 text-secondary">Checking you in…</p>
      </div>

      <!-- Success -->
      <div v-else-if="step === 'done'" class="cardBg p-4 text-center">
        <div class="result-icon success"><i class="bi bi-check-lg"></i></div>
        <h1 class="h4 mb-1">
          {{ result.isNew ? 'Welcome to the family' : 'Welcome' }}, {{ result.name }}!
        </h1>
        <p class="text-secondary mb-3">
          {{ result.already ? 'You were already checked in to' : "You're checked in to" }}
          <strong>{{ result.session }}</strong>.
        </p>
        <p class="small text-secondary mb-0">
          Next time, just scan the QR code at the entrance — this phone will check you in automatically.
        </p>
      </div>

      <!-- Invalid / expired QR code -->
      <div v-else-if="step === 'invalid'" class="cardBg p-4 text-center">
        <div class="result-icon danger"><i class="bi bi-qr-code-scan"></i></div>
        <h1 class="h5 mb-1">Check-in isn't open</h1>
        <p class="text-secondary mb-0">{{ message || 'Please scan the QR code displayed at the church entrance.' }}</p>
      </div>

      <!-- Unknown device: member or new? -->
      <div v-else-if="step === 'choice'" class="cardBg p-4">
        <h1 class="h4 mb-1">Welcome to church!</h1>
        <p class="text-secondary mb-4">We don't recognise this phone yet. Which one describes you?</p>
        <div class="d-grid gap-3">
          <button class="btn btn-warning btn-lg choice-btn" @click="goTo('phone')">
            <i class="bi bi-person-check"></i>
            <span>
              <strong>I'm already a member</strong>
              <small>Find me by my phone number</small>
            </span>
          </button>
          <button class="btn btn-outline-warning btn-lg choice-btn" @click="goTo('register')">
            <i class="bi bi-person-plus"></i>
            <span>
              <strong>I'm new here</strong>
              <small>Create my member profile</small>
            </span>
          </button>
        </div>
      </div>

      <!-- Existing member: phone lookup -->
      <div v-else-if="step === 'phone'" class="cardBg p-4">
        <button class="btn btn-link px-0 mb-2 text-decoration-none" @click="goTo('choice')">
          <i class="bi bi-arrow-left"></i> Back
        </button>
        <h1 class="h4 mb-1">Find your profile</h1>
        <p class="text-secondary mb-3">Enter the phone number you registered with.</p>
        <form @submit.prevent="lookupPhone()">
          <label for="phone" class="form-label">Phone number</label>
          <input id="phone" v-model.trim="phone" type="tel" inputmode="tel" autocomplete="tel"
                 class="form-control form-control-lg" :class="{ 'is-invalid': lookupPhoneError }"
                 placeholder="024 xxx xxxx" required>
          <div class="invalid-feedback">{{ lookupPhoneError }}</div>
          <div class="mb-3"></div>

          <!-- Several members share this phone (e.g. a family) -->
          <div v-if="options.length" class="mb-3">
            <p class="form-label mb-2">This number is shared. Who are you?</p>
            <div class="d-grid gap-2">
              <button v-for="o in options" :key="o.id" type="button"
                      class="btn btn-outline-warning text-start" @click="lookupPhone(o.id)">
                <i class="bi bi-person me-2"></i>{{ o.name }}
              </button>
            </div>
          </div>

          <p v-if="message" class="text-danger small">{{ message }}</p>
          <div v-if="notFound" class="alert alert-warning small">
            We couldn't find that number.
            <a href="#" @click.prevent="goTo('register')">Register as someone new</a> instead?
          </div>

          <button v-if="!options.length" class="btn btn-primary w-100" type="submit" :disabled="busy || !phone || !!lookupPhoneError">
            <span v-if="busy" class="spinner-border spinner-border-sm me-2"></span>Check me in
          </button>
        </form>
      </div>

      <!-- New member registration -->
      <div v-else-if="step === 'register'" class="cardBg p-4">
        <button class="btn btn-link px-0 mb-2 text-decoration-none" @click="goTo('choice')">
          <i class="bi bi-arrow-left"></i> Back
        </button>
        <h1 class="h4 mb-1">Welcome! First time here?</h1>
        <p class="text-secondary mb-3">
          Fill in your details so we can welcome you and check you in.
          Fields marked <span class="text-danger fw-bold">*</span> are required.
        </p>
        <form class="row g-3" @submit.prevent="register()">
          <div class="col-12">
            <p class="form-section-title mb-0"><i class="bi bi-person-vcard"></i> Important</p>
          </div>
                <div class="col-12">
                    <span class="form-label d-block">I am joining as <span class="text-danger">*</span></span>
                    <div class="btn-group w-100" role="group" aria-label="Member or visitor">
                        <input type="radio" class="btn-check" id="ciTypeMember" value="member" v-model="member.member_type">
                        <label class="btn btn-outline-primary" for="ciTypeMember"><i class="bi bi-person-check me-1"></i> Member</label>
                        <input type="radio" class="btn-check" id="ciTypeVisitor" value="visitor" v-model="member.member_type">
                        <label class="btn btn-outline-primary" for="ciTypeVisitor"><i class="bi bi-person-walking me-1"></i> Visitor</label>
                    </div>
                </div>
          <div class="col-12">
            <label for="name" class="form-label">Full name <span class="text-danger">*</span></label>
            <input id="name" v-model="member.name" type="text" class="form-control" autocomplete="name" required>
          </div>
          <div class="col-md-6">
            <label for="rphone" class="form-label">Phone <span class="text-danger">*</span></label>
            <input id="rphone" v-model="member.phone" type="tel" inputmode="tel" class="form-control"
                   :class="{ 'is-invalid': regPhoneErrors.phone }" placeholder="024 xxx xxxx" required>
            <div class="invalid-feedback">{{ regPhoneErrors.phone }}</div>
          </div>
          <div class="col-md-6">
            <label for="loc" class="form-label">Location <span class="text-danger">*</span></label>
            <input id="loc" v-model="member.location" type="text" class="form-control" placeholder="Klagon near …" required>
          </div>
          <div class="col-md-6">
            <label for="prof" class="form-label">Profession <span class="text-danger">*</span></label>
            <input id="prof" v-model="member.profession" type="text" maxlength="100" class="form-control" placeholder="e.g. Teacher" required>
          </div>
          <div class="col-md-6">
            <label for="dob" class="form-label">Date of birth <span class="text-danger">*</span></label>
            <input id="dob" v-model="member.dob" type="date" class="form-control" required>
          </div>
          <div class="col-6">
            <label for="status" class="form-label">Marital status <span class="text-danger">*</span></label>
            <select id="status" v-model="member.status" class="form-select">
              <option v-for="s in statuses" :key="s" :value="s">{{ s }}</option>
            </select>
          </div>
          <div class="col-6">
            <label for="ministry" class="form-label">Ministry <span class="text-danger">*</span></label>
            <select id="ministry" v-model="member.ministry" class="form-select">
              <option v-for="m in ministries" :key="m" :value="m">{{ m }}</option>
            </select>
          </div>
          <div class="col-6">
            <label for="dept" class="form-label">Department</label>
            <select id="dept" v-model="member.department" class="form-select">
              <option v-for="d in departments" :key="d" :value="d">{{ d }}</option>
            </select>
          </div>
          <div class="col-6">
            <label for="cell" class="form-label">Cell</label>
            <select id="cell" v-model="member.cell" class="form-select">
              <option v-for="c in cells" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>

          <!-- Extras (optional), collapsible -->
          <div class="col-12">
            <button type="button" class="extras-toggle" :aria-expanded="showExtras" aria-controls="regExtras" @click="showExtras = !showExtras">
              <i class="bi" :class="showExtras ? 'bi-chevron-down' : 'bi-chevron-right'"></i>
              <span class="form-section-title mb-0"><i class="bi bi-plus-square-dotted"></i> Extras</span>
              <span class="text-secondary small">optional: second phone, emergency contact, map pin</span>
            </button>
          </div>
          <div v-show="showExtras" id="regExtras" class="col-12">
            <div class="row g-3">
              <div class="col-md-6">
                <label for="rphone2" class="form-label">Second phone</label>
                <input id="rphone2" v-model="member.phone_two" type="tel" inputmode="tel" class="form-control"
                       :class="{ 'is-invalid': regPhoneErrors.phone_two }">
                <div class="invalid-feedback">{{ regPhoneErrors.phone_two }}</div>
              </div>
              <div class="col-md-6 d-none d-md-block"></div>
              <div class="col-md-6">
                <label for="emName" class="form-label">Emergency contact name</label>
                <input id="emName" v-model="member.emergency_contact_name" type="text" maxlength="100" class="form-control" placeholder="e.g. Ama Mensah (sister)">
              </div>
              <div class="col-md-6">
                <label for="emPhone" class="form-label">Emergency contact phone</label>
                <input id="emPhone" v-model="member.emergency_contact_phone" type="tel" inputmode="tel" class="form-control"
                       :class="{ 'is-invalid': regPhoneErrors.emergency_contact_phone }">
                <div class="invalid-feedback">{{ regPhoneErrors.emergency_contact_phone }}</div>
              </div>
              <div class="col-12">
                <label class="form-label">Where do you live? <span class="text-secondary fw-normal">(tap the map)</span></label>
                <LocationPicker v-model="pin" at-church />
              </div>
            </div>
          </div>

          <div class="col-12">
            <p v-if="message" class="text-danger small mb-2">{{ message }}</p>
            <button class="btn btn-primary w-100" type="submit" :disabled="busy">
              <span v-if="busy" class="spinner-border spinner-border-sm me-2"></span>Register &amp; check in
            </button>
          </div>
        </form>
      </div>

      <!-- Unexpected error -->
      <div v-else class="cardBg p-4 text-center">
        <div class="result-icon danger"><i class="bi bi-exclamation-lg"></i></div>
        <h1 class="h5 mb-1">Something went wrong</h1>
        <p class="text-secondary mb-3">{{ message }}</p>
        <button class="btn btn-outline-warning" @click="start()">Try again</button>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import { getDeviceToken, saveDeviceToken } from '../utils/deviceToken'
import LocationPicker from '../components/locationPicker.vue'
import { phoneError } from '../utils/phone'
import { loadGroups, groupOptions } from '../utils/groups'

export default {
  name: 'CheckIn',
  components: { LocationPicker },
  data() {
    return {
      pin: { latitude: null, longitude: null },
      phoneChecked: false,
      code: null,
      step: 'loading',
      message: '',
      busy: false,
      result: {},
      phone: '',
      options: [],
      notFound: false,
      showExtras: false,
      statuses: ['single', 'married', 'child'],
      groups: { department: [], ministry: [], cell: [] },
      member: {
        member_type: 'visitor',
        name: '',
        phone: '',
        phone_two: '',
        location: '',
        dob: '',
        status: 'single',
        ministry: 'youth',
        department: 'N/A',
        cell: 'N/A',
        profession: '',
        emergency_contact_name: '',
        emergency_contact_phone: ''
      }
    }
  },
  computed: {
    // Group lists come from /api/groups
    departments() { return groupOptions(this.groups.department, this.member.department, true) },
    ministries() { return groupOptions(this.groups.ministry, this.member.ministry) },
    cells() { return groupOptions(this.groups.cell, this.member.cell, true) },
    // Lookup: only complain once something has been typed
    lookupPhoneError() {
      return this.phone ? phoneError(this.phone, true) : ''
    },
    // Registration: errors show once typed, or after a submit attempt
    regPhoneErrors() {
      const show = v => this.phoneChecked || (v != null && String(v).trim() !== '')
      return {
        phone: show(this.member.phone) ? phoneError(this.member.phone, true) : '',
        phone_two: show(this.member.phone_two) ? phoneError(this.member.phone_two, false) : '',
        emergency_contact_phone: show(this.member.emergency_contact_phone) ? phoneError(this.member.emergency_contact_phone, false) : ''
      }
    }
  },
  mounted() {
    this.code = this.$route.query.s || null
    this.start()
    loadGroups().then(groups => {
      this.groups = groups
      // Default ministry 'youth' may not exist; fall back to the first one
      if (this.member.ministry === 'youth' && groups.ministry.length && !groups.ministry.includes('youth')) {
        this.member.ministry = groups.ministry[0]
      }
    }).catch(() => { /* the form still works with the current values */ })
  },
  methods: {
    goTo(step) {
      this.step = step
      this.message = ''
      this.notFound = false
      this.options = []
    },

    // Try the saved device first; fall back to the member/new choice
    async start() {
      this.message = ''
      if (!this.code) {
        this.step = 'invalid'
        return
      }
      this.step = 'loading'
      try {
        const { data } = await axios.post('/api/attendance/checkin', {
          code: this.code,
          deviceToken: getDeviceToken()
        })
        if (data.status === 'checked_in') this.finish(data)
        else this.step = 'choice'
      } catch (error) {
        this.handleError(error)
      }
    },

    async lookupPhone(memberId) {
      this.busy = true
      this.message = ''
      this.notFound = false
      try {
        const { data } = await axios.post('/api/attendance/link', {
          code: this.code,
          phone: this.phone,
          memberId
        })
        if (data.status === 'checked_in') this.finish(data)
        else if (data.status === 'choose') this.options = data.options
        else if (data.status === 'not_found') this.notFound = true
      } catch (error) {
        this.handleError(error, true)
      } finally {
        this.busy = false
      }
    },

    async register() {
      this.phoneChecked = true
      const phoneMsg = this.regPhoneErrors.phone || this.regPhoneErrors.phone_two || this.regPhoneErrors.emergency_contact_phone
      if (phoneMsg) {
        // the problem may be in the collapsed Extras section
        if (!this.regPhoneErrors.phone) this.showExtras = true
        this.message = phoneMsg
        return
      }
      if (!String(this.member.profession || '').trim()) {
        this.message = 'Please enter your profession'
        return
      }
      this.busy = true
      this.message = ''
      try {
        const { data } = await axios.post('/api/attendance/register', {
          code: this.code,
          member: { ...this.member, ...this.pin }
        })
        this.finish(data)
      } catch (error) {
        this.handleError(error, true)
      } finally {
        this.busy = false
      }
    },

    finish(data) {
      saveDeviceToken(data.deviceToken)
      this.result = data
      this.step = 'done'
    },

    // inline = keep the user on the current form and show the message there
    handleError(error, inline = false) {
      const data = error.response && error.response.data
      const msg = (data && (data.message || (typeof data === 'string' ? data : ''))) ||
        'Network error — check your connection and try again.'
      if (data && data.status === 'invalid_session') {
        this.message = msg
        this.step = 'invalid'
        return
      }
      this.message = msg
      if (!inline) this.step = 'error'
    }
  }
}
</script>

<style scoped>
.checkin { max-width: 520px; }
.result-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  margin-bottom: 1rem;
}
.result-icon.success { background: var(--ggc-success-soft); color: var(--ggc-success); }
.result-icon.danger { background: var(--ggc-danger-soft); color: var(--ggc-danger); }
.choice-btn {
  display: flex;
  align-items: center;
  gap: 1rem;
  text-align: left;
  padding: 1rem 1.25rem;
}
.choice-btn .bi { font-size: 1.6rem; }
.choice-btn span { display: flex; flex-direction: column; line-height: 1.3; }
.choice-btn small { font-size: .8rem; opacity: .8; font-weight: 400; }
.form-select { text-transform: capitalize; }
</style>

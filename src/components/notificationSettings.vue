<template>
  <div class="notif">
    <div v-if="!loaded" class="text-center py-3"><span class="spinner-border spinner-border-sm"></span></div>
    <form v-else @submit.prevent="save">
      <p class="small text-secondary mb-3">
        Automatic SMS. Each uses SMS credit, and all start switched off.
        Messages go out in Ghana time while the server is running.
      </p>

      <!-- Tithe receipts -->
      <section class="notif-item">
        <div class="notif-head">
          <div>
            <p class="notif-title"><i class="bi bi-receipt"></i> Tithe receipts</p>
            <p class="notif-sub">When tithes are merged, each payer gets their own receipt.</p>
          </div>
          <div class="form-check form-switch m-0">
            <input id="nTithe" v-model="form.tithe_enabled" class="form-check-input" type="checkbox" role="switch" aria-label="Tithe receipts">
          </div>
        </div>
        <div v-if="form.tithe_enabled" class="notif-body">
          <TemplateField v-model="form.tithe_template" :extra="vars.tithe" :sample="samples.tithe" field-id="nTitheMsg" />
          <p v-if="status.tithes.unmerged" class="small text-secondary mb-0 mt-2">
            {{ status.tithes.unmerged }} tithe{{ status.tithes.unmerged === 1 ? '' : 's' }} waiting to be merged.
          </p>
        </div>
      </section>

      <!-- Birthdays -->
      <section class="notif-item">
        <div class="notif-head">
          <div>
            <p class="notif-title"><i class="bi bi-cake2"></i> Birthday messages</p>
            <p class="notif-sub">Sent once a day to members whose birthday it is.</p>
          </div>
          <div class="form-check form-switch m-0">
            <input id="nBirthday" v-model="form.birthday_enabled" class="form-check-input" type="checkbox" role="switch" aria-label="Birthday messages">
          </div>
        </div>
        <div v-if="form.birthday_enabled" class="notif-body">
          <div class="d-flex align-items-center gap-2 mb-2 flex-wrap">
            <label for="nBirthdayTime" class="form-label mb-0 small">Send at</label>
            <input id="nBirthdayTime" v-model="form.birthday_time" type="time" class="form-control form-control-sm w-auto">
            <span class="small text-secondary">{{ birthdayNote }}</span>
          </div>
          <TemplateField v-model="form.birthday_template" :extra="vars.birthday" :sample="samples.birthday" field-id="nBirthdayMsg" />
        </div>
        <div class="bday-list">
          <p class="small fw-semibold mb-1">Birthdays in the next 7 days</p>
          <p v-if="!upcomingBirthdays.length" class="small text-secondary mb-0">None coming up.</p>
          <ul v-else>
            <li v-for="b in upcomingBirthdays" :key="b.id + b.date">
              <span class="chip" :class="b.in_days === 0 ? 'chip-success' : 'chip-info'">{{ bdayWhen(b) }}</span>
              <span class="flex-grow-1">{{ b.name }}</span>
              <span class="small text-secondary">turns {{ b.age }}</span>
              <span class="small text-secondary text-nowrap">{{ bdaySendNote(b) }}</span>
            </li>
          </ul>
        </div>
      </section>

      <!-- Event reminders -->
      <section class="notif-item">
        <div class="notif-head">
          <div>
            <p class="notif-title"><i class="bi bi-calendar2-event"></i> Event reminders</p>
            <p class="notif-sub">Sent to all members before each upcoming event (not recurring ones).</p>
          </div>
          <div class="form-check form-switch m-0">
            <input id="nEvent" v-model="form.event_enabled" class="form-check-input" type="checkbox" role="switch" aria-label="Event reminders">
          </div>
        </div>
        <div v-if="form.event_enabled" class="notif-body">
          <div class="d-flex align-items-center gap-2 mb-2 flex-wrap">
            <label for="nLead" class="form-label mb-0 small">Send</label>
            <select id="nLead" v-model.number="form.event_lead_minutes" class="form-select form-select-sm w-auto">
              <option v-for="o in leadOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
            <span class="small text-secondary">the event starts</span>
          </div>
          <TemplateField v-model="form.event_template" :extra="vars.event" :sample="samples.event" field-id="nEventMsg" />
          <div v-if="status.events.length" class="small mt-2">
            <p class="text-secondary mb-1">Coming up:</p>
            <ul class="event-list">
              <li v-for="e in status.events" :key="e.id">
                <strong>{{ e.subject || 'Untitled event' }}</strong> · {{ fmt(e.start_date) }}
                <span class="text-secondary">
                  <template v-if="e.reminder_sent_at"> · reminder sent</template>
                  <template v-else-if="new Date(remindAt(e)) <= now"> · reminder goes out within a minute of saving</template>
                  <template v-else> · reminder {{ fmt(remindAt(e)) }}</template>
                </span>
              </li>
            </ul>
          </div>
          <p v-else class="small text-secondary mt-2 mb-0">No upcoming events.</p>
        </div>
      </section>

      <!-- Missed services (managed on the Attendance page) -->
      <section class="notif-item">
        <div class="notif-head">
          <div>
            <p class="notif-title"><i class="bi bi-person-exclamation"></i> Missed-services follow-up</p>
            <p class="notif-sub">
              <template v-if="followup">
                {{ followup.enabled ? 'On' : 'Off' }}: after {{ followup.missed_count }} missed services in a row.
              </template>
              Set it up on the <router-link :to="{ name: 'attendance' }">Attendance page</router-link>.
            </p>
          </div>
          <span v-if="followup" class="chip" :class="followup.enabled ? 'chip-success' : 'chip-warning'">{{ followup.enabled ? 'On' : 'Off' }}</span>
        </div>
      </section>

      <div class="d-flex justify-content-end mt-3">
        <button type="submit" class="btn btn-sm btn-primary px-4" :disabled="saving || hasErrors">
          <span v-if="saving" class="spinner-border spinner-border-sm me-1"></span><i v-else class="bi bi-check2 me-1"></i>Save notifications
        </button>
      </div>

      <!-- Recent activity -->
      <details class="mt-3" v-if="status.logs.length">
        <summary class="small fw-semibold">Recent automatic messages</summary>
        <ul class="log-list">
          <li v-for="l in status.logs" :key="l.id">
            <span class="chip" :class="l.failed && !l.sent ? 'chip-danger' : l.failed ? 'chip-warning' : 'chip-success'">{{ kindLabel[l.kind] }}</span>
            <span class="small">{{ l.label }}</span>
            <span class="small text-secondary">· {{ fmt(l.createdAt) }} · {{ l.sent }} sent<template v-if="l.failed">, {{ l.failed }} failed</template><template v-if="l.skipped">, {{ l.skipped }} skipped</template></span>
            <div v-if="l.error" class="small text-danger">{{ l.error }}</div>
          </li>
        </ul>
      </details>
    </form>
  </div>
</template>

<script>
import axios from 'axios'
import { getToken } from '@/utils/auth'
import { unknownVariables } from '@/utils/messageTemplate'
import TemplateField from './templateField.vue'

export default {
  name: 'NotificationSettings',
  components: { TemplateField },
  data() {
    return {
      loaded: false,
      saving: false,
      form: {},
      status: { events: [], logs: [], tithes: { unmerged: 0 }, birthdays: { today: [] } },
      vars: { tithe: [], birthday: [], event: [] },
      followup: null,
      now: new Date(),
      kindLabel: { tithe: 'Tithe receipts', birthday: 'Birthdays', event: 'Event reminder' },
      leadOptions: [
        { value: 30, label: '30 minutes before' },
        { value: 60, label: '1 hour before' },
        { value: 180, label: '3 hours before' },
        { value: 360, label: '6 hours before' },
        { value: 720, label: '12 hours before' },
        { value: 1440, label: '1 day before' },
        { value: 2880, label: '2 days before' },
        { value: 10080, label: '1 week before' }
      ],
      samples: {
        tithe: { amount: '50.00', date: 'Sun, 3 Jan 2027', receipt_no: 'TTE0128' },
        birthday: { age: '34' },
        event: { event: 'Youth Conference', date: 'Fri, 8 Jan 2027', time: '18:00' }
      }
    }
  },
  computed: {
    auth() { return { headers: { Authorization: `Bearer ${getToken()}` } } },
    hasErrors() {
      return ['tithe', 'birthday', 'event'].some(k => unknownVariables(this.form[`${k}_template`] || '', this.vars[k]).length)
    },
    upcomingBirthdays() {
      return this.status.birthdays.upcoming || []
    },
    birthdayNote() {
      const n = this.status.birthdays.today.length
      const who = n ? `${n} birthday${n === 1 ? '' : 's'} today` : 'No birthdays today'
      if (this.status.birthdays.sentToday) return `${who} · today's already sent`
      return who
    }
  },
  created() {
    this.load()
    axios.get('/api/attendance/followup', this.auth).then(r => { this.followup = r.data }).catch(() => {})
  },
  methods: {
    bdayWhen(b) {
      if (b.in_days === 0) return 'Today'
      if (b.in_days === 1) return 'Tomorrow'
      const [y, m, d] = b.date.split('-').map(Number)
      return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
    },
    bdaySendNote(b) {
      if (!this.status.settings?.birthday_enabled) return 'Not sending (switched off)'
      if (b.in_days === 0) {
        if (this.status.birthdays.sentToday) return 'Sent today'
        return this.status.birthdays.sendsAt ? `Sends at ${this.status.settings.birthday_time || '07:00'}` : 'Not sent'
      }
      return `Sends at ${this.status.settings.birthday_time || '07:00'}`
    },
    apply(data) {
      const s = data.settings
      this.form = {
        tithe_enabled: !!s.tithe_enabled,
        tithe_template: s.tithe_template || '',
        birthday_enabled: !!s.birthday_enabled,
        birthday_time: s.birthday_time || '07:00',
        birthday_template: s.birthday_template || '',
        event_enabled: !!s.event_enabled,
        event_lead_minutes: s.event_lead_minutes || 1440,
        event_template: s.event_template || ''
      }
      // keep a custom lead time selectable
      if (!this.leadOptions.some(o => o.value === this.form.event_lead_minutes)) {
        this.leadOptions.push({ value: this.form.event_lead_minutes, label: `${this.form.event_lead_minutes} minutes before` })
      }
      this.status = data
      this.vars = data.variables
      this.now = new Date()
    },
    async load() {
      try {
        const { data } = await axios.get('/api/notifications', this.auth)
        this.apply(data)
        this.loaded = true
      } catch (e) {
        this.$toast.error(e)
      }
    },
    async save() {
      if (this.saving) return
      this.saving = true
      try {
        const { data } = await axios.post('/api/notifications', this.form, this.auth)
        this.apply(data)
        this.$toast.success('Notification settings saved')
      } catch (e) {
        this.$toast.error(e)
      } finally {
        this.saving = false
      }
    },
    remindAt(e) {
      return new Date(new Date(e.start_date).getTime() - this.form.event_lead_minutes * 60000)
    },
    fmt(d) {
      const date = new Date(d)
      if (isNaN(date)) return ''
      return date.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    }
  }
}
</script>

<style scoped>
.bday-list { margin-top: .7rem; padding-top: .6rem; border-top: 1px dashed var(--ggc-border); }
.bday-list ul { list-style: none; padding: 0; margin: 0; }
.bday-list li { display: flex; align-items: center; gap: .5rem; padding: .25rem 0; font-size: .88rem; }
.notif-item { border: 1px solid var(--ggc-border); border-radius: 12px; padding: .8rem .95rem; margin-bottom: .7rem; }
.notif-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
.notif-title { margin: 0; font-weight: 650; font-size: .92rem; }
.notif-title .bi { color: #2563eb; margin-right: .3rem; }
.notif-sub { margin: .1rem 0 0; font-size: .8rem; color: var(--ggc-text-3); }
.notif-body { margin-top: .75rem; padding-top: .75rem; border-top: 1px dashed var(--ggc-border); }
.form-switch .form-check-input { width: 2.4em; height: 1.3em; cursor: pointer; }
.event-list, .log-list { list-style: none; padding: 0; margin: 0; }
.event-list li { padding: .15rem 0; }
.log-list li { padding: .45rem 0; border-bottom: 1px solid var(--ggc-border); }
.log-list li:last-child { border-bottom: 0; }
</style>

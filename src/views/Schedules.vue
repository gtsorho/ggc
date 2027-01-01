<template>
  <div class="schedules">
    <div class="page-header">
      <div>
        <h1>Scheduled Messages</h1>
        <p>SMS that send themselves on the days and times you choose (Ghana time).</p>
      </div>
      <button class="btn btn-sm btn-primary" @click="openEditor()">
        <i class="bi bi-plus-lg me-1"></i> New scheduled message
      </button>
    </div>

    <div v-if="loading && !schedules.length" class="panel empty-state">
      <span class="spinner-border spinner-border-sm"></span>
      <p class="mt-2">Loading…</p>
    </div>

    <div v-else-if="!schedules.length" class="panel empty-state">
      <i class="bi bi-alarm"></i>
      <p>No scheduled messages yet.</p>
      <p class="small">For example: a reminder to all members every Saturday at 5 pm, or birthday wishes every morning.</p>
      <button class="btn btn-sm btn-outline-primary mt-2" @click="openEditor()">Create one</button>
    </div>

    <div v-else class="row g-3">
      <div class="col-md-6 col-xl-4" v-for="s in schedules" :key="s.id">
        <div class="panel sched-card h-100" :class="{ off: !s.enabled }">
          <div class="d-flex align-items-start gap-2">
            <div class="flex-grow-1 min-w-0">
              <p class="sched-title text-truncate" :title="s.title">{{ s.title }}</p>
              <p class="sched-when"><i class="bi bi-alarm"></i> {{ s.when }}</p>
            </div>
            <div class="form-check form-switch m-0" :title="s.enabled ? 'On' : 'Off'">
              <input class="form-check-input" type="checkbox" role="switch" :checked="s.enabled"
                     :disabled="busyId === s.id" :aria-label="`Turn ${s.title} ${s.enabled ? 'off' : 'on'}`"
                     @change="toggle(s, $event.target.checked)">
            </div>
          </div>

          <ul class="sched-facts">
            <li><i class="bi bi-people"></i> {{ audienceLabel(s) }}
              <span v-if="s.recipients" class="text-secondary">
                · {{ s.recipients.reachable }} with a phone<span v-if="s.recipients.total !== s.recipients.reachable"> of {{ s.recipients.total }}</span>
              </span>
            </li>
            <li class="text-truncate"><i class="bi bi-chat-left-text"></i>
              <template v-if="s.template">Template: {{ s.template.title }}</template>
              <template v-else-if="s.body">{{ s.body }}</template>
              <span v-else class="text-danger">No message: its template was deleted</span>
            </li>
            <li><i class="bi bi-send"></i>
              <template v-if="s.enabled && s.nextRun">Next: <strong>{{ fmtDateTime(s.nextRun) }}</strong></template>
              <span v-else-if="s.enabled" class="text-secondary">Nothing coming up</span>
              <span v-else class="text-secondary">Off</span>
            </li>
          </ul>

          <div v-if="s.lastRun" class="last-run">
            <span class="chip" :class="runChip(s.lastRun)">{{ runLabel(s.lastRun) }}</span>
            <span class="text-secondary small">{{ fmtDateTime(s.lastRun.createdAt) }}<template v-if="s.lastRun.manual"> · sent manually</template></span>
          </div>

          <div class="sched-actions">
            <button class="btn btn-sm btn-outline-primary" @click="openEditor(s)"><i class="bi bi-pencil-square"></i> Edit</button>
            <button class="btn btn-sm btn-outline-secondary" :disabled="busyId === s.id" @click="sendNow(s)"><i class="bi bi-send"></i> Send now</button>
            <button class="btn btn-sm btn-outline-secondary" @click="openHistory(s)" title="History"><i class="bi bi-clock-history"></i></button>
            <button class="btn btn-sm btn-outline-danger ms-auto" :disabled="busyId === s.id" @click="remove(s)" title="Delete"><i class="bi bi-trash3"></i></button>
          </div>
        </div>
      </div>
    </div>

    <!-- Editor -->
    <div v-if="editor" class="sm-backdrop" @click.self="closeEditor">
      <form class="sm-card" role="dialog" aria-modal="true" :aria-label="form.id ? 'Edit scheduled message' : 'New scheduled message'" @submit.prevent="save">
        <div class="sm-head">
          <h2>{{ form.id ? 'Edit scheduled message' : 'New scheduled message' }}</h2>
          <button type="button" class="btn-close" aria-label="Close" @click="closeEditor"></button>
        </div>

        <div class="row g-3">
          <div class="col-12">
            <label for="sTitle" class="form-label">Name <span class="text-danger">*</span></label>
            <input id="sTitle" v-model="form.title" maxlength="100" class="form-control form-control-sm" placeholder="e.g. Saturday service reminder" required>
          </div>

          <!-- Message -->
          <div class="col-12">
            <p class="form-section-title"><i class="bi bi-chat-left-text"></i> Message</p>
            <div class="seg">
              <button type="button" :class="{ active: form.source === 'template' }" @click="form.source = 'template'">Use a template</button>
              <button type="button" :class="{ active: form.source === 'custom' }" @click="form.source = 'custom'">Write a message</button>
            </div>
          </div>
          <div class="col-12" v-if="form.source === 'template'">
            <select v-model="form.messageTemplateId" class="form-select form-select-sm" aria-label="Template">
              <option :value="null" disabled>Choose a template…</option>
              <option v-for="t in templates" :key="t.id" :value="t.id">{{ t.title }}</option>
            </select>
            <p class="form-text mb-0">
              The template's current wording is used each time it sends.
              <router-link :to="{ name: 'templates' }">Manage templates</router-link>
            </p>
          </div>
          <div class="col-12" v-else>
            <div class="var-chips">
              <span class="small text-secondary me-1">Insert:</span>
              <button v-for="v in variables" :key="v.key" type="button" class="var-chip" @click="insertVar(v.key)" :title="`e.g. ${v.example}`">{{ v.label }}</button>
            </div>
            <textarea ref="body" v-model="form.body" rows="4" maxlength="612" class="form-control form-control-sm" placeholder="Hello {first_name}, a reminder that service starts at 9am tomorrow. - {church}"></textarea>
            <div class="d-flex justify-content-between small mt-1">
              <span v-if="unknown.length" class="text-danger"><i class="bi bi-exclamation-triangle"></i> Unknown: {{ unknown.join(', ') }}</span>
              <span v-else class="text-secondary">Variables are filled in for each person.</span>
              <span class="text-secondary">{{ (form.body || '').length }}/612 · {{ parts }} SMS</span>
            </div>
          </div>

          <!-- Recipients -->
          <div class="col-12">
            <p class="form-section-title"><i class="bi bi-people"></i> Send to</p>
          </div>
          <div :class="needsValue ? 'col-md-6' : 'col-12'">
            <select v-model="form.audience" class="form-select form-select-sm" aria-label="Recipients">
              <option value="all">Everyone (members and visitors)</option>
              <option value="members">Members only</option>
              <option value="visitors">Visitors only</option>
              <option value="attendees_today">People who checked in that day</option>
              <option value="ministry">A ministry</option>
              <option value="cell">A cell</option>
              <option value="department">A department</option>
              <option value="birthdays">Members with a birthday that day</option>
              <option value="absentees">Members who missed recent services</option>
            </select>
          </div>
          <div class="col-md-6" v-if="['ministry', 'cell', 'department'].includes(form.audience)">
            <select v-model="form.audience_value" class="form-select form-select-sm" :aria-label="`Choose a ${form.audience}`">
              <option :value="null" disabled>Choose a {{ form.audience }}…</option>
              <option v-for="g in groups[form.audience] || []" :key="g" :value="g" class="text-capitalize">{{ g }}</option>
            </select>
          </div>
          <div class="col-md-6" v-if="form.audience === 'attendees_today'">
            <select v-model="form.audience_value" class="form-select form-select-sm" aria-label="Who among those who checked in">
              <option value="all">Everyone who checked in</option>
              <option value="member">Members who checked in</option>
              <option value="visitor">Visitors who checked in</option>
            </select>
          </div>
          <div class="col-md-6" v-if="form.audience === 'absentees'">
            <div class="input-group input-group-sm">
              <span class="input-group-text">Missed the last</span>
              <input v-model.number="form.audience_value" type="number" min="1" max="10" class="form-control" aria-label="Number of services">
              <span class="input-group-text">services</span>
            </div>
          </div>

          <!-- When -->
          <div class="col-12">
            <p class="form-section-title"><i class="bi bi-alarm"></i> When</p>
            <div class="seg">
              <button type="button" :class="{ active: form.schedule_type === 'weekly' }" @click="form.schedule_type = 'weekly'">Every week</button>
              <button type="button" :class="{ active: form.schedule_type === 'once' }" @click="form.schedule_type = 'once'">Once</button>
            </div>
          </div>
          <div class="col-md-8" v-if="form.schedule_type === 'weekly'">
            <div class="day-chips" role="group" aria-label="Days">
              <button v-for="(d, i) in dayNames" :key="i" type="button" class="day-chip" :class="{ active: form.days.includes(i) }"
                      :aria-pressed="form.days.includes(i)" @click="toggleDay(i)">{{ d }}</button>
            </div>
            <button type="button" class="btn btn-link btn-sm p-0 mt-1" @click="form.days = form.days.length === 7 ? [] : [0, 1, 2, 3, 4, 5, 6]">
              {{ form.days.length === 7 ? 'Clear days' : 'Every day' }}
            </button>
          </div>
          <div class="col-md-8" v-else>
            <label for="sDate" class="form-label">Date</label>
            <input id="sDate" v-model="form.run_date" type="date" :min="todayStr" class="form-control form-control-sm">
          </div>
          <div class="col-md-4">
            <label for="sTime" class="form-label">Time</label>
            <input id="sTime" v-model="form.time" type="time" class="form-control form-control-sm" required>
          </div>

          <div class="col-12">
            <div class="form-check form-switch">
              <input id="sEnabled" v-model="form.enabled" class="form-check-input" type="checkbox" role="switch">
              <label for="sEnabled" class="form-check-label">On: send automatically</label>
            </div>
          </div>

          <!-- Live preview -->
          <div class="col-12">
            <div class="preview-box" :class="{ dim: previewing }">
              <template v-if="previewError"><i class="bi bi-info-circle me-1"></i>{{ previewError }}</template>
              <template v-else-if="preview">
                <div><strong>{{ preview.when }}</strong>
                  <span v-if="form.enabled && preview.nextRun"> · next on {{ fmtDateTime(preview.nextRun) }}</span>
                </div>
                <div class="mt-1">
                  <i class="bi bi-people"></i>
                  <strong>{{ preview.reachable }}</strong> will get it
                  <span v-if="preview.total !== preview.reachable" class="text-secondary">({{ preview.total - preview.reachable }} of {{ preview.total }} have no valid phone)</span>
                  <span v-if="['birthdays', 'absentees', 'attendees_today'].includes(form.audience)" class="text-secondary"> today. This changes from day to day.</span>
                </div>
                <div v-if="preview.names.length" class="small text-secondary mt-1 text-truncate">{{ preview.names.join(', ') }}<span v-if="preview.total > preview.names.length">…</span></div>
                <div v-if="preview.sample" class="sample mt-2">
                  <span class="small text-secondary">To {{ preview.sample.name }}:</span>
                  <p class="mb-0">{{ preview.sample.text }}</p>
                </div>
              </template>
              <template v-else>Fill in the form to see who will get it.</template>
            </div>
          </div>
        </div>

        <div class="sm-foot">
          <button type="button" class="btn btn-sm btn-outline-secondary" @click="closeEditor">Cancel</button>
          <button type="submit" class="btn btn-sm btn-primary" :disabled="saving || unknown.length > 0">
            <span v-if="saving" class="spinner-border spinner-border-sm me-1"></span>{{ form.id ? 'Save changes' : 'Create' }}
          </button>
        </div>
      </form>
    </div>

    <!-- History -->
    <div v-if="history" class="sm-backdrop" @click.self="history = null">
      <div class="sm-card" role="dialog" aria-modal="true" :aria-label="`History: ${history.schedule.title}`">
        <div class="sm-head">
          <h2>History · {{ history.schedule.title }}</h2>
          <button type="button" class="btn-close" aria-label="Close" @click="history = null"></button>
        </div>
        <div v-if="history.loading" class="text-center py-4"><span class="spinner-border spinner-border-sm"></span></div>
        <div v-else-if="!history.runs.length" class="empty-state small-empty"><i class="bi bi-clock-history"></i><p>Not sent yet.</p></div>
        <ul v-else class="run-list">
          <li v-for="r in history.runs" :key="r.id">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <span class="chip" :class="runChip(r)">{{ runLabel(r) }}</span>
              <span class="small">{{ fmtDateTime(r.createdAt) }}</span>
              <span class="small text-secondary">{{ r.manual ? 'Sent manually' : 'Scheduled' }}</span>
            </div>
            <div class="small text-secondary mt-1" v-if="r.status !== 'running'">
              {{ r.recipients }} recipients · {{ r.sent }} sent · {{ r.failed }} failed · {{ r.skipped }} skipped
            </div>
            <div class="small text-danger mt-1" v-if="r.error">{{ r.error }}</div>
          </li>
        </ul>
        <div class="sm-foot">
          <button type="button" class="btn btn-sm btn-outline-secondary" @click="openHistory(history.schedule)"><i class="bi bi-arrow-clockwise"></i> Refresh</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import { getToken } from '@/utils/auth'
import { loadGroups } from '@/utils/groups'
import { VARIABLES, unknownVariables, smsParts } from '@/utils/messageTemplate'

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const pad = n => String(n).padStart(2, '0')

function emptyForm() {
  return {
    id: null,
    title: '',
    source: 'template',
    messageTemplateId: null,
    body: '',
    audience: 'all',
    audience_value: null,
    schedule_type: 'weekly',
    days: [6],
    run_date: null,
    time: '17:00',
    enabled: true
  }
}

export default {
  name: 'Schedules',
  data() {
    return {
      schedules: [],
      templates: [],
      groups: { department: [], ministry: [], cell: [] },
      loading: false,
      busyId: null,
      editor: false,
      form: emptyForm(),
      saving: false,
      preview: null,
      previewError: '',
      previewing: false,
      previewTimer: null,
      history: null,
      pollTimer: null,
      variables: VARIABLES,
      dayNames: DAY_NAMES
    }
  },
  computed: {
    auth() { return { headers: { Authorization: `Bearer ${getToken()}` } } },
    todayStr() {
      const d = new Date()
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    },
    unknown() { return this.form.source === 'custom' ? unknownVariables(this.form.body || '') : [] },
    parts() { return smsParts(this.form.body || '') },
    needsValue() { return ['ministry', 'cell', 'department', 'absentees', 'attendees_today'].includes(this.form.audience) },
    payload() {
      const f = this.form
      return {
        title: f.title,
        enabled: f.enabled,
        messageTemplateId: f.source === 'template' ? f.messageTemplateId : null,
        body: f.source === 'custom' ? f.body : null,
        audience: f.audience,
        audience_value: this.needsValue ? f.audience_value : null,
        schedule_type: f.schedule_type,
        days: f.schedule_type === 'weekly' ? f.days : [],
        run_date: f.schedule_type === 'once' ? f.run_date : null,
        time: f.time
      }
    }
  },
  watch: {
    // Refresh the preview shortly after the form changes
    payload: {
      deep: true,
      handler() {
        if (!this.editor) return
        clearTimeout(this.previewTimer)
        this.previewTimer = setTimeout(this.loadPreview, 500)
      }
    },
    'form.audience'(audience, old) {
      if (audience === old) return
      this.form.audience_value = audience === 'absentees' ? 3 : audience === 'attendees_today' ? 'all' : null
    }
  },
  created() {
    this.load()
    axios.get('/api/templates', this.auth).then(r => { this.templates = r.data }).catch(() => {})
    loadGroups().then(g => { this.groups = g }).catch(() => {})
    window.addEventListener('keydown', this.onKeydown)
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.onKeydown)
    clearTimeout(this.previewTimer)
    clearTimeout(this.pollTimer)
  },
  methods: {
    async load() {
      this.loading = true
      try {
        const { data } = await axios.get('/api/schedules', this.auth)
        this.schedules = data
      } catch (e) {
        this.$toast.error(e)
      } finally {
        this.loading = false
      }
    },
    replace(updated) {
      const i = this.schedules.findIndex(s => s.id === updated.id)
      if (i >= 0) this.schedules.splice(i, 1, updated)
      else this.schedules.unshift(updated)
    },

    openEditor(s = null) {
      this.preview = null
      this.previewError = ''
      if (s) {
        this.form = {
          id: s.id,
          title: s.title,
          source: s.messageTemplateId || !s.body ? 'template' : 'custom',
          messageTemplateId: s.messageTemplateId,
          body: s.body || '',
          audience: s.audience,
          audience_value: s.audience === 'absentees' ? Number(s.audience_value) || 3 : s.audience_value,
          schedule_type: s.schedule_type,
          days: [...s.days],
          run_date: s.run_date,
          time: s.time,
          enabled: s.enabled
        }
      } else {
        this.form = emptyForm()
      }
      this.editor = true
      // the audience watcher resets audience_value; restore it after it runs
      const value = this.form.audience_value
      this.$nextTick(() => {
        this.form.audience_value = value
        this.loadPreview()
      })
    },
    closeEditor() {
      this.editor = false
      clearTimeout(this.previewTimer)
    },
    onKeydown(e) {
      if (e.key !== 'Escape') return
      if (this.history) this.history = null
      else if (this.editor) this.closeEditor()
    },

    toggleDay(i) {
      const days = this.form.days
      this.form.days = days.includes(i) ? days.filter(d => d !== i) : [...days, i].sort()
    },
    insertVar(key) {
      const el = this.$refs.body
      const text = this.form.body || ''
      const token = `{${key}}`
      const start = el ? el.selectionStart : text.length
      const end = el ? el.selectionEnd : text.length
      this.form.body = text.slice(0, start) + token + text.slice(end)
      this.$nextTick(() => {
        if (!el) return
        el.focus()
        el.selectionStart = el.selectionEnd = start + token.length
      })
    },

    async loadPreview() {
      if (!this.editor) return
      // Skip the request until the form is complete enough
      const p = this.payload
      const missing =
        (p.messageTemplateId == null && !String(p.body || '').trim()) ? 'Choose a template or write a message.'
        : (this.needsValue && (p.audience_value === null || p.audience_value === '')) ? `Choose ${p.audience === 'absentees' ? 'the number of services' : 'a ' + p.audience}.`
        : (p.schedule_type === 'weekly' && !p.days.length) ? 'Choose at least one day.'
        : (p.schedule_type === 'once' && !p.run_date) ? 'Choose the date to send.'
        : this.unknown.length ? `Fix the unknown variable${this.unknown.length > 1 ? 's' : ''} first.`
        : ''
      if (missing) {
        this.preview = null
        this.previewError = missing
        return
      }
      this.previewing = true
      try {
        const { data } = await axios.post('/api/schedules/preview', { ...p, title: p.title || 'Preview' }, this.auth)
        this.preview = data
        this.previewError = ''
      } catch (e) {
        this.preview = null
        this.previewError = (e.response && typeof e.response.data === 'string' && e.response.data) || 'Could not load the preview.'
      } finally {
        this.previewing = false
      }
    },

    async save() {
      if (this.saving) return
      this.saving = true
      try {
        const url = this.form.id ? `/api/schedules/update/${this.form.id}` : '/api/schedules'
        const { data } = await axios.post(url, this.payload, this.auth)
        this.replace(data)
        this.$toast.success(this.form.id ? 'Scheduled message updated' : 'Scheduled message created')
        this.closeEditor()
      } catch (e) {
        this.$toast.error(e)
      } finally {
        this.saving = false
      }
    },

    async toggle(s, enabled) {
      this.busyId = s.id
      try {
        const { data } = await axios.post(`/api/schedules/toggle/${s.id}`, { enabled }, this.auth)
        this.replace(data)
        this.$toast.success(`${s.title} turned ${enabled ? 'on' : 'off'}`)
      } catch (e) {
        this.$toast.error(e)
        this.replace({ ...s }) // put the switch back
      } finally {
        this.busyId = null
      }
    },

    async sendNow(s) {
      const count = s.recipients ? s.recipients.reachable : 0
      if (!confirm(`Send "${s.title}" now to ${count} member${count === 1 ? '' : 's'}? This uses SMS credit.`)) return
      this.busyId = s.id
      try {
        await axios.post(`/api/schedules/run/${s.id}`, {}, this.auth)
        this.$toast.success('Sending… check the history for the result')
        this.load()
        // pick up the finished run
        clearTimeout(this.pollTimer)
        this.pollTimer = setTimeout(this.load, 8000)
      } catch (e) {
        this.$toast.error(e)
      } finally {
        this.busyId = null
      }
    },

    async remove(s) {
      if (!confirm(`Delete the scheduled message "${s.title}" and its history?`)) return
      this.busyId = s.id
      try {
        await axios.delete(`/api/schedules/delete/${s.id}`, this.auth)
        this.schedules = this.schedules.filter(x => x.id !== s.id)
        this.$toast.success('Scheduled message deleted')
      } catch (e) {
        this.$toast.error(e)
      } finally {
        this.busyId = null
      }
    },

    async openHistory(s) {
      this.history = { schedule: s, runs: [], loading: true }
      try {
        const { data } = await axios.get(`/api/schedules/runs/${s.id}`, this.auth)
        if (this.history && this.history.schedule.id === s.id) this.history = { schedule: s, runs: data, loading: false }
      } catch (e) {
        this.$toast.error(e)
        this.history = null
      }
    },

    audienceLabel(s) {
      switch (s.audience) {
        case 'ministry': return `${s.audience_value} ministry`
        case 'cell': return `${s.audience_value} cell`
        case 'department': return `${s.audience_value} department`
        case 'birthdays': return 'Birthdays that day'
        case 'absentees': return `Missed the last ${s.audience_value} services`
        case 'members': return 'Members only'
        case 'visitors': return 'Visitors only'
        case 'attendees_today': return { member: 'Members', visitor: 'Visitors' }[s.audience_value]
          ? `${{ member: 'Members', visitor: 'Visitors' }[s.audience_value]} who checked in that day`
          : 'Everyone who checked in that day'
        default: return 'Everyone'
      }
    },
    runLabel(r) {
      if (r.status === 'running') return 'Sending…'
      if (r.status === 'failed') return 'Failed'
      return r.failed ? `${r.sent} sent, ${r.failed} failed` : `${r.sent} sent`
    },
    runChip(r) {
      if (r.status === 'running') return 'chip-info'
      if (r.status === 'failed') return 'chip-danger'
      return r.failed ? 'chip-warning' : 'chip-success'
    },
    fmtDateTime(iso) {
      const d = new Date(iso)
      if (isNaN(d)) return ''
      return d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    }
  }
}
</script>

<style scoped>
.min-w-0 { min-width: 0; }
.empty-state { text-align: center; padding: 2.5rem 1rem; color: var(--ggc-text-3); }
.empty-state .bi { font-size: 1.8rem; display: block; margin-bottom: .4rem; }
.empty-state p { margin: 0; font-size: .88rem; }
.small-empty { padding: 1.5rem .5rem; }

.sched-card { padding: 1rem 1.1rem; display: flex; flex-direction: column; gap: .6rem; }
.sched-card.off { opacity: .7; }
.sched-title { margin: 0; font-weight: 650; font-size: .98rem; }
.sched-when { margin: .1rem 0 0; font-size: .82rem; color: #2563eb; font-weight: 600; }
.sched-facts { list-style: none; padding: 0; margin: 0; font-size: .83rem; display: grid; gap: .3rem; color: var(--ggc-text-2); }
.sched-facts .bi { color: var(--ggc-text-3); margin-right: .3rem; }
.last-run { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
.sched-actions { display: flex; gap: .4rem; flex-wrap: wrap; margin-top: auto; padding-top: .3rem; }

.sm-backdrop {
  position: fixed; inset: 0; z-index: 1060; display: flex; align-items: center; justify-content: center;
  padding: 1rem; background: rgba(15, 23, 42, .45);
}
.sm-card {
  width: 100%; max-width: 620px; max-height: 94vh; overflow-y: auto;
  background: #fff; border-radius: 16px; padding: 1.2rem 1.35rem; box-shadow: 0 20px 50px rgba(15, 23, 42, .25);
}
.sm-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
.sm-head h2 { font-size: 1.1rem; margin: 0; }
.sm-foot { display: flex; justify-content: flex-end; gap: .5rem; margin-top: 1.1rem; }

.seg { display: inline-flex; border: 1px solid var(--ggc-border); border-radius: 10px; overflow: hidden; }
.seg button { border: 0; background: transparent; padding: .35rem .8rem; font-size: .82rem; color: var(--ggc-text-2); }
.seg button + button { border-left: 1px solid var(--ggc-border); }
.seg button.active { background: #2563eb; color: #fff; }

.var-chips { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem; margin-bottom: .4rem; }
.var-chip { border: 1px solid #d6e3ff; background: #eef4ff; color: #2563eb; border-radius: 999px; padding: .05rem .55rem; font-size: .74rem; }
.var-chip:hover { background: #dfe9ff; }

.day-chips { display: flex; flex-wrap: wrap; gap: .35rem; }
.day-chip { min-width: 46px; border: 1px solid var(--ggc-border); background: #fff; border-radius: 10px; padding: .35rem .5rem; font-size: .82rem; color: var(--ggc-text-2); }
.day-chip.active { background: #2563eb; border-color: #2563eb; color: #fff; font-weight: 600; }

.preview-box { padding: .75rem .9rem; border-radius: 10px; background: #f6f8fc; border: 1px solid var(--ggc-border); font-size: .85rem; transition: opacity .2s; }
.preview-box.dim { opacity: .6; }
.sample { background: #fff; border: 1px solid var(--ggc-border); border-radius: 10px; padding: .5rem .7rem; }
.sample p { white-space: pre-wrap; }

.run-list { list-style: none; padding: 0; margin: 0; }
.run-list li { padding: .6rem 0; border-bottom: 1px solid var(--ggc-border); }
.run-list li:last-child { border-bottom: 0; }

@media (max-width: 575px) {
  .sm-backdrop { align-items: flex-end; padding: 0; }
  .sm-card { max-width: none; border-radius: 16px 16px 0 0; }
}
</style>

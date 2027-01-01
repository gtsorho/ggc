<template>
  <div class="overview">
    <div class="page-header">
      <div>
        <h1>{{ greeting }}</h1>
        <p>Your church family at a glance.</p>
      </div>
      <div class="d-flex gap-2 flex-wrap">
        <router-link :to="{ name: 'attendance' }" class="btn btn-sm btn-primary">
          <i class="bi bi-clipboard-check me-1"></i> Take attendance
        </router-link>
        <router-link :to="{ name: 'members' }" class="btn btn-sm btn-outline-primary">
          <i class="bi bi-person-plus me-1"></i> Add member
        </router-link>
      </div>
    </div>

    <div v-if="loading && !data" class="row g-3">
      <div class="col-6 col-xl-3" v-for="i in 4" :key="i"><div class="skeleton tile-skel"></div></div>
    </div>

    <div v-else-if="error && !data" class="panel empty-state">
      <i class="bi bi-cloud-slash"></i>
      <p>Couldn't load the overview.</p>
      <button class="btn btn-sm btn-outline-primary mt-2" @click="load">Try again</button>
    </div>

    <template v-else-if="data">
      <!-- Stat tiles -->
      <div class="row g-3">
        <div class="col-6 col-xl-3" v-for="t in tiles" :key="t.label">
          <div class="panel stat">
            <span class="stat-icon" :style="{ background: t.bg, color: t.color }"><i class="bi" :class="t.icon"></i></span>
            <div class="min-w-0">
              <p class="stat-label">{{ t.label }}</p>
              <p class="stat-value">{{ t.value }}</p>
              <p class="stat-note">{{ t.note }}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="row g-3 mt-1">
        <!-- Attendance trend -->
        <div class="col-lg-8">
          <div class="panel h-100 p-3 p-md-4">
            <div class="panel-head">
              <div>
                <p class="panel-title">Attendance</p>
                <p class="panel-subtitle">Check-ins at the last {{ data.attendance.length || '' }} services</p>
              </div>
              <router-link :to="{ name: 'attendance' }" class="btn btn-sm btn-outline-primary">Sessions</router-link>
            </div>
            <div v-if="data.attendance.length" class="bars" role="img" :aria-label="attendanceAria">
              <div class="bar-col" v-for="s in data.attendance" :key="s.id" :title="`${s.title} · ${fmtDate(s.date)}: ${s.count} present`">
                <span class="bar-num">{{ s.count }}</span>
                <div class="bar-track">
                  <div class="bar" :class="{ open: s.is_open }" :style="{ height: barHeight(s.count) }"></div>
                </div>
                <span class="bar-label">{{ shortDate(s.date) }}</span>
              </div>
            </div>
            <div v-else class="empty-state">
              <i class="bi bi-qr-code"></i>
              <p>No services recorded yet. Create a session on the Attendance page.</p>
            </div>
          </div>
        </div>

        <!-- Missing members -->
        <div class="col-lg-4">
          <div class="panel h-100 p-3 p-md-4">
            <div class="panel-head">
              <div>
                <p class="panel-title">Missing members</p>
                <p class="panel-subtitle">Missed the last {{ data.followup.missed_count }} services in a row</p>
              </div>
              <span class="chip" :class="data.followup.enabled ? 'chip-success' : 'chip-warning'" :title="data.followup.enabled ? 'Follow-up SMS is on' : 'Follow-up SMS is off'">
                SMS {{ data.followup.enabled ? 'on' : 'off' }}
              </span>
            </div>
            <ul v-if="data.followup.absentees.length" class="plain-list">
              <li v-for="a in data.followup.absentees" :key="a.id">
                <div class="min-w-0">
                  <p class="li-main text-truncate">{{ a.name }}</p>
                  <p class="li-sub">{{ a.lastAttended ? 'Last seen ' + fmtDate(a.lastAttended) : 'No check-ins yet' }}</p>
                </div>
                <a v-if="a.phone" :href="`tel:${a.phone}`" class="icon-link" :title="`Call ${a.name}`" :aria-label="`Call ${a.name}`"><i class="bi bi-telephone"></i></a>
                <span v-if="a.alreadyAlerted" class="chip chip-info ms-1" title="Already sent a follow-up SMS">texted</span>
              </li>
            </ul>
            <div v-else class="empty-state small-empty">
              <i class="bi bi-emoji-smile"></i>
              <p>{{ data.followup.countedSessions < data.followup.missed_count ? 'Not enough services yet to tell.' : 'Nobody has missed that many in a row.' }}</p>
            </div>
            <router-link v-if="data.followup.total > data.followup.absentees.length" :to="{ name: 'attendance' }" class="see-all">
              See all {{ data.followup.total }} on the Attendance page
            </router-link>
          </div>
        </div>
      </div>

      <div class="row g-3 mt-1">
        <!-- Ministry / cell / department breakdown -->
        <div class="col-lg-5">
          <div class="panel h-100 p-3 p-md-4">
            <div class="panel-head">
              <div>
                <p class="panel-title">Members by {{ breakdownLabel }}</p>
                <p class="panel-subtitle">{{ breakdown.none ? `${breakdown.none} not in any ${breakdownLabel}` : `Across ${breakdown.list.length} groups` }}</p>
              </div>
              <select class="form-select form-select-sm w-auto" v-model="breakdownBy" aria-label="Group members by">
                <option value="byMinistry">Ministry</option>
                <option value="byCell">Cell</option>
                <option value="byDepartment">Department</option>
              </select>
            </div>
            <ul v-if="breakdown.list.length" class="plain-list hbars">
              <li v-for="g in breakdown.list.slice(0, 8)" :key="g.name">
                <span class="hbar-name text-truncate text-capitalize">{{ g.name }}</span>
                <div class="hbar-track"><div class="hbar" :style="{ width: pct(g.count) }"></div></div>
                <span class="hbar-num">{{ g.count }}</span>
              </li>
            </ul>
            <div v-else class="empty-state small-empty"><i class="bi bi-diagram-3"></i><p>No members in a {{ breakdownLabel }} yet.</p></div>
            <router-link :to="{ name: 'groups' }" class="see-all">Manage groups</router-link>
          </div>
        </div>

        <!-- Birthdays -->
        <div class="col-md-6 col-lg-3">
          <div class="panel h-100 p-3 p-md-4">
            <div class="panel-head">
              <div>
                <p class="panel-title">Birthdays</p>
                <p class="panel-subtitle">Next 14 days</p>
              </div>
            </div>
            <ul v-if="data.birthdays.length" class="plain-list">
              <li v-for="b in data.birthdays" :key="b.id">
                <div class="min-w-0">
                  <p class="li-main text-truncate">{{ b.name }}</p>
                  <p class="li-sub">{{ birthdayLabel(b) }}</p>
                </div>
                <i v-if="b.inDays === 0" class="bi bi-cake2 text-warning" title="Today"></i>
              </li>
            </ul>
            <div v-else class="empty-state small-empty"><i class="bi bi-calendar-heart"></i><p>No birthdays coming up.</p></div>
          </div>
        </div>

        <!-- Upcoming events + newest members -->
        <div class="col-md-6 col-lg-4">
          <div class="panel p-3 p-md-4">
            <div class="panel-head">
              <div><p class="panel-title">Upcoming events</p></div>
              <router-link :to="{ name: 'events' }" class="btn btn-sm btn-outline-primary">Events</router-link>
            </div>
            <ul v-if="data.upcomingEvents.length" class="plain-list">
              <li v-for="e in data.upcomingEvents" :key="e.id">
                <span class="date-badge">
                  <span>{{ monthShort(e.start_date) }}</span><strong>{{ new Date(e.start_date).getDate() }}</strong>
                </span>
                <div class="min-w-0">
                  <p class="li-main text-truncate">{{ e.subject || 'Untitled event' }}</p>
                  <p class="li-sub">{{ fmtDate(e.start_date) }}</p>
                </div>
              </li>
            </ul>
            <div v-else class="empty-state small-empty"><i class="bi bi-calendar2"></i><p>No upcoming events.</p></div>
          </div>

          <div class="panel p-3 p-md-4 mt-3">
            <div class="panel-head">
              <div><p class="panel-title">Newest members</p></div>
            </div>
            <ul v-if="data.members.recent.length" class="plain-list">
              <li v-for="m in data.members.recent" :key="m.id">
                <span class="avatar">{{ initials(m.name) }}</span>
                <div class="min-w-0">
                  <p class="li-main text-truncate">{{ m.name }}</p>
                  <p class="li-sub">Joined {{ fmtDate(m.createdAt) }}</p>
                </div>
              </li>
            </ul>
            <div v-else class="empty-state small-empty"><i class="bi bi-people"></i><p>No members yet.</p></div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script>
import axios from 'axios'
import { authState, getToken } from '@/utils/auth'

export default {
  name: 'Overview',
  data() {
    return { data: null, loading: false, error: false, breakdownBy: 'byMinistry' }
  },
  created() { this.load() },
  computed: {
    greeting() {
      const h = new Date().getHours()
      const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
      const name = authState.user && authState.user.username
      return name ? `${part}, ${name}` : part
    },
    tiles() {
      const d = this.data
      const att = d.attendance
      const last = att.length ? att[att.length - 1] : null
      const prev = att.length > 1 ? att[att.length - 2] : null
      const avg = att.length ? Math.round(att.reduce((s, a) => s + a.count, 0) / att.length) : 0
      let lastNote = 'No services yet'
      if (last) {
        lastNote = prev
          ? `${last.count >= prev.count ? '▲' : '▼'} ${Math.abs(last.count - prev.count)} vs previous`
          : fmt(last.date)
      }
      return [
        { label: 'Members', value: d.members.counted ?? d.members.total, note: `Not counted: ${d.members.visitors || 0} visitor${d.members.visitors === 1 ? '' : 's'}, ${d.members.klintaps || 0} klintaps`, icon: 'bi-people', color: '#2563eb', bg: '#e8f0fe' },
        { label: 'New this month', value: d.members.newThisMonth, note: new Date().toLocaleDateString('en-GB', { month: 'long' }), icon: 'bi-person-plus', color: '#16a34a', bg: '#e8f7ee' },
        { label: 'Last service', value: last ? last.count : '—', note: lastNote, icon: 'bi-clipboard-check', color: '#7c3aed', bg: '#f1eafe' },
        { label: 'Average attendance', value: avg, note: att.length ? `Over ${att.length} services` : '—', icon: 'bi-graph-up', color: '#d97706', bg: '#fff4d6' }
      ]
    },
    maxCount() {
      return Math.max(1, ...this.data.attendance.map(a => a.count))
    },
    attendanceAria() {
      return 'Attendance: ' + this.data.attendance.map(a => `${this.shortDate(a.date)} ${a.count}`).join(', ')
    },
    breakdown() {
      return this.data.members[this.breakdownBy] || { list: [], none: 0 }
    },
    breakdownLabel() {
      return { byMinistry: 'ministry', byCell: 'cell', byDepartment: 'department' }[this.breakdownBy]
    }
  },
  methods: {
    async load() {
      this.loading = true
      this.error = false
      try {
        const res = await axios.get('/api/overview', { headers: { Authorization: `Bearer ${getToken()}` } })
        this.data = res.data
      } catch (e) {
        this.error = true
        this.$toast.error(e)
      } finally {
        this.loading = false
      }
    },
    barHeight(count) {
      return `${Math.max(count ? 4 : 0, (count / this.maxCount) * 100)}%`
    },
    pct(count) {
      const max = Math.max(1, ...this.breakdown.list.map(g => g.count))
      return `${(count / max) * 100}%`
    },
    fmtDate(d) { return fmt(d) },
    shortDate(d) {
      const date = parseDate(d)
      return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    },
    monthShort(d) { return new Date(d).toLocaleDateString('en-GB', { month: 'short' }) },
    birthdayLabel(b) {
      if (b.inDays === 0) return 'Today'
      if (b.inDays === 1) return 'Tomorrow'
      const d = new Date(b.dob)
      return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · in ${b.inDays} days`
    },
    initials(name) {
      return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('')
    }
  }
}

// 'YYYY-MM-DD' strings are dates, not UTC midnights — parse them as local dates
function parseDate(d) {
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split('-').map(Number)
    return new Date(y, m - 1, day)
  }
  return new Date(d)
}
function fmt(d) {
  const date = parseDate(d)
  return isNaN(date) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
</script>

<style scoped>
.min-w-0 { min-width: 0; }
.panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }

.stat { display: flex; align-items: center; gap: .85rem; padding: 1rem; height: 100%; }
.stat-icon { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; font-size: 1.25rem; flex-shrink: 0; }
.stat-label { margin: 0; font-size: .78rem; color: var(--ggc-text-3); }
.stat-value { margin: 0; font-size: 1.5rem; font-weight: 700; line-height: 1.2; }
.stat-note { margin: 0; font-size: .75rem; color: var(--ggc-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.bars { display: flex; align-items: stretch; gap: .5rem; height: 220px; }
.bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; min-width: 0; }
.bar-num { font-size: .75rem; font-weight: 600; color: var(--ggc-text-2); }
.bar-track { flex: 1; width: 100%; max-width: 46px; display: flex; align-items: flex-end; }
.bar { width: 100%; border-radius: 8px 8px 3px 3px; background: linear-gradient(180deg, #4f7cf7, #2563eb); transition: height .4s ease; }
.bar.open { background: repeating-linear-gradient(45deg, #93b0fb, #93b0fb 6px, #7a9cf9 6px, #7a9cf9 12px); }
.bar-label { font-size: .7rem; color: var(--ggc-text-3); margin-top: .3rem; white-space: nowrap; }

.plain-list { list-style: none; padding: 0; margin: 0; }
.plain-list li { display: flex; align-items: center; gap: .65rem; padding: .5rem 0; border-bottom: 1px solid var(--ggc-border); }
.plain-list li:last-child { border-bottom: 0; }
.li-main { margin: 0; font-weight: 600; font-size: .88rem; }
.li-sub { margin: 0; font-size: .75rem; color: var(--ggc-text-3); }
.plain-list li > .min-w-0 { flex: 1; }
.icon-link { color: var(--ggc-text-2); padding: .25rem .4rem; border-radius: 8px; }
.icon-link:hover { background: var(--ggc-border); }

.hbars li { border-bottom: 0; padding: .35rem 0; }
.hbar-name { width: 34%; font-size: .85rem; }
.hbar-track { flex: 1; height: 10px; background: #eef1f6; border-radius: 6px; overflow: hidden; }
.hbar { height: 100%; background: #2563eb; border-radius: 6px; transition: width .4s ease; }
.hbar-num { width: 2.5rem; text-align: right; font-size: .82rem; font-weight: 600; }

.date-badge { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 44px; height: 44px; border-radius: 10px; background: #e8f0fe; color: #2563eb; line-height: 1; flex-shrink: 0; }
.date-badge span { font-size: .62rem; text-transform: uppercase; }
.date-badge strong { font-size: 1rem; }
.avatar { width: 34px; height: 34px; border-radius: 50%; background: #e8f7ee; color: #16a34a; display: grid; place-items: center; font-size: .75rem; font-weight: 700; flex-shrink: 0; }

.see-all { display: inline-block; margin-top: .75rem; font-size: .8rem; }
.empty-state { text-align: center; padding: 2.5rem 1rem; color: var(--ggc-text-3); }
.empty-state .bi { font-size: 1.8rem; display: block; margin-bottom: .4rem; }
.empty-state p { margin: 0; font-size: .88rem; }
.small-empty { padding: 1.5rem .5rem; }

.skeleton { border-radius: 12px; background: linear-gradient(90deg, #f1f4f9 25%, #e8ecf3 37%, #f1f4f9 63%); background-size: 400% 100%; animation: shimmer 1.4s ease infinite; }
.tile-skel { height: 92px; }
@keyframes shimmer { 0% { background-position: 100% 50%; } 100% { background-position: 0 50%; } }

@media (max-width: 575px) {
  .bars { height: 170px; gap: .25rem; }
  .bar-label { font-size: .6rem; }
  .stat-value { font-size: 1.25rem; }
}
</style>

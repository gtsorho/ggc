<template>
  <div class="reports">
    <div class="page-header">
      <div>
        <h1>Message Reports</h1>
        <p>Every SMS the app sends, to one person or many, and whether it arrived.</p>
      </div>
      <div class="d-flex gap-2 align-items-center">
        <select v-model="source" class="form-select form-select-sm w-auto" aria-label="Type of message">
          <option value="">All messages</option>
          <option v-for="(label, key) in visibleSources" :key="key" :value="key">{{ label }}</option>
        </select>
        <button class="btn btn-sm btn-outline-secondary" @click="load()" title="Refresh"><i class="bi bi-arrow-clockwise"></i></button>
      </div>
    </div>

    <div v-if="loaded && !deliveryReports" class="alert alert-info small py-2">
      <i class="bi bi-info-circle me-1"></i>
      Delivery reports aren't switched on yet, so messages show as <strong>sent</strong> (accepted by the SMS provider) rather than <strong>delivered</strong>.
      An admin can switch them on by setting <code>PUBLIC_URL</code> on the server.
    </div>

    <div class="legend small mb-2">
      <span><span class="dot seg-delivered"></span>Delivered: reached the phone</span>
      <span><span class="dot seg-sent"></span>Sent: accepted by the SMS provider</span>
      <span><span class="dot seg-failed"></span>Failed</span>
      <span><span class="dot seg-skipped"></span>Skipped: no valid phone</span>
    </div>

    <div v-if="!loaded" class="panel empty-state"><span class="spinner-border spinner-border-sm"></span></div>
    <div v-else-if="!batches.length" class="panel empty-state">
      <i class="bi bi-envelope"></i>
      <p>No messages sent yet{{ source ? ' of this type' : '' }}.</p>
    </div>

    <div v-else class="panel p-0">
      <div class="table-responsive">
        <table class="w-100">
          <thead>
            <tr>
              <th>When</th>
              <th>Type</th>
              <th>Message</th>
              <th class="text-center">People</th>
              <th style="min-width: 180px">Delivery</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in batches" :key="b.id" class="batch-row" @click="openBatch(b.id)">
              <td class="text-nowrap small">{{ fmt(b.createdAt) }}</td>
              <td><span class="chip" :class="sourceChip[b.source]">{{ sources[b.source] || b.source }}</span></td>
              <td class="small">
                <div class="text-truncate label-cell" :title="b.label">{{ b.label || '—' }}</div>
                <div v-if="b.created_by" class="text-secondary">by {{ b.created_by }}</div>
              </td>
              <td class="text-center">{{ b.counts.total }}</td>
              <td>
                <div class="delivery-bar" role="img" :aria-label="aria(b.counts)">
                  <span v-for="seg in segments(b.counts)" :key="seg.key" :class="`seg-${seg.key}`" :style="{ width: seg.pct + '%' }"></span>
                </div>
                <div class="small mt-1 text-secondary">
                  <template v-if="b.counts.pending">{{ b.counts.pending }} sending · </template>
                  {{ b.counts.delivered }} delivered · {{ b.counts.sent }} sent
                  <span v-if="b.counts.failed" class="text-danger"> · {{ b.counts.failed }} failed</span>
                  <span v-if="b.counts.skipped"> · {{ b.counts.skipped }} skipped</span>
                </div>
              </td>
              <td class="text-end"><i class="bi bi-chevron-right text-secondary"></i></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="batches.length < total" class="text-center p-2">
        <button class="btn btn-sm btn-link" :disabled="loadingMore" @click="load(true)">Show more</button>
      </div>
    </div>

    <!-- One send -->
    <div v-if="detail" class="rp-backdrop" @click.self="closeDetail">
      <div class="rp-card" role="dialog" aria-modal="true" :aria-label="`Report: ${detail.batch.label || ''}`">
        <div class="rp-head">
          <div class="min-w-0">
            <span class="chip" :class="sourceChip[detail.batch.source]">{{ sources[detail.batch.source] || detail.batch.source }}</span>
            <h2 class="mt-1">{{ detail.batch.label || 'Message' }}</h2>
            <p class="small text-secondary mb-0">{{ fmt(detail.batch.createdAt) }}<template v-if="detail.batch.created_by"> · by {{ detail.batch.created_by }}</template></p>
          </div>
          <button type="button" class="btn-close" aria-label="Close" @click="closeDetail"></button>
        </div>

        <div class="delivery-bar big" role="img" :aria-label="aria(detail.counts)">
          <span v-for="seg in segments(detail.counts)" :key="seg.key" :class="`seg-${seg.key}`" :style="{ width: seg.pct + '%' }"></span>
        </div>
        <div class="status-filters">
          <button v-for="f in statusFilters" :key="f.key" type="button" class="sf" :class="{ active: statusFilter === f.key }"
                  @click="statusFilter = f.key">
            <span v-if="f.key" class="dot" :class="`seg-${f.key}`"></span>{{ f.label }} <strong>{{ f.key ? detail.counts[f.key] : detail.counts.total }}</strong>
          </button>
        </div>

        <div class="d-flex justify-content-between align-items-center gap-2 mb-2 flex-wrap">
          <input v-model.trim="search" type="search" class="form-control form-control-sm search" placeholder="Search name or phone" aria-label="Search recipients">
          <button v-if="detail.counts.failed" class="btn btn-sm btn-outline-danger" :disabled="retrying" @click="retry">
            <span v-if="retrying" class="spinner-border spinner-border-sm me-1"></span><i v-else class="bi bi-arrow-repeat me-1"></i>Send the {{ detail.counts.failed }} failed again
          </button>
        </div>

        <ul class="msg-list">
          <li v-for="m in shownMessages" :key="m.id">
            <div class="d-flex align-items-start gap-2">
              <span class="chip" :class="statusChip[m.status]">{{ statusLabel[m.status] }}</span>
              <div class="flex-grow-1 min-w-0">
                <div class="small"><strong>{{ m.name || 'Unknown' }}</strong> <span class="text-secondary">{{ m.phone || 'no phone' }}</span></div>
                <div v-if="m.error" class="small text-danger">{{ m.error }}</div>
                <details class="small">
                  <summary class="text-secondary">Message</summary>
                  <p class="msg-text">{{ m.text }}</p>
                </details>
              </div>
              <span class="small text-secondary text-nowrap">{{ m.status_at ? fmtTime(m.status_at) : '' }}</span>
            </div>
          </li>
          <li v-if="!shownMessages.length" class="text-center text-secondary small py-3">No messages here.</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import { getToken, isAdmin } from '@/utils/auth'

const SOURCES = {
  manual: 'Sent by hand',
  scheduled: 'Scheduled',
  tithe: 'Tithe receipts',
  birthday: 'Birthdays',
  event: 'Event reminder',
  followup: 'Missed services',
  retry: 'Sent again'
}

export default {
  name: 'MessageReports',
  data() {
    return {
      batches: [],
      total: 0,
      loaded: false,
      loadingMore: false,
      deliveryReports: true,
      source: '',
      detail: null,
      statusFilter: '',
      search: '',
      retrying: false,
      refreshTimer: null,
      sources: SOURCES,
      sourceChip: { manual: 'chip-info', scheduled: 'chip-info', tithe: 'chip-warning', birthday: 'chip-success', event: 'chip-info', followup: 'chip-warning', retry: '' },
      statusLabel: { pending: 'Sending', sent: 'Sent', delivered: 'Delivered', failed: 'Failed', skipped: 'Skipped' },
      statusChip: { pending: '', sent: 'chip-info', delivered: 'chip-success', failed: 'chip-danger', skipped: 'chip-warning' },
      statusFilters: [
        { key: '', label: 'All' },
        { key: 'delivered', label: 'Delivered' },
        { key: 'sent', label: 'Sent' },
        { key: 'failed', label: 'Failed' },
        { key: 'skipped', label: 'Skipped' },
        { key: 'pending', label: 'Sending' }
      ]
    }
  },
  computed: {
    auth() { return { headers: { Authorization: `Bearer ${getToken()}` } } },
    visibleSources() {
      if (isAdmin()) return SOURCES
      const { tithe, ...rest } = SOURCES // officers don't see tithe receipts
      return rest
    },
    shownMessages() {
      if (!this.detail) return []
      const q = this.search.toLowerCase()
      const digits = q.replace(/\D/g, '')
      return this.detail.messages.filter(m => {
        if (this.statusFilter && m.status !== this.statusFilter) return false
        if (!q) return true
        return String(m.name || '').toLowerCase().includes(q) || (digits.length >= 3 && String(m.phone || '').replace(/\D/g, '').includes(digits))
      })
    }
  },
  watch: {
    source() { this.load() }
  },
  created() {
    this.load().then(() => {
      if (this.$route.query.batch) this.openBatch(Number(this.$route.query.batch))
    })
    window.addEventListener('keydown', this.onKeydown)
  },
  beforeUnmount() {
    clearTimeout(this.refreshTimer)
    window.removeEventListener('keydown', this.onKeydown)
  },
  methods: {
    async load(more = false) {
      if (more) this.loadingMore = true
      try {
        const params = { limit: 30, offset: more ? this.batches.length : 0 }
        if (this.source) params.source = this.source
        const { data } = await axios.get('/api/sms/batches', { ...this.auth, params })
        this.batches = more ? [...this.batches, ...data.batches] : data.batches
        this.total = data.total
        this.deliveryReports = data.deliveryReports
        this.loaded = true
        this.scheduleRefresh()
      } catch (e) {
        this.$toast.error(e)
      } finally {
        this.loadingMore = false
      }
    },
    // Keep refreshing while something is still sending or recently sent
    scheduleRefresh() {
      clearTimeout(this.refreshTimer)
      const recent = this.batches.some(b => b.counts.pending || Date.now() - new Date(b.createdAt) < 10 * 60000)
      if (recent) {
        this.refreshTimer = setTimeout(async () => {
          if (!this.detail) await this.load()
          else { await this.refreshDetail(); this.scheduleRefresh() }
        }, 15000)
      }
    },
    async openBatch(id) {
      this.statusFilter = ''
      this.search = ''
      try {
        const { data } = await axios.get(`/api/sms/batches/${id}`, this.auth)
        this.detail = data
        if (this.$route.query.batch != id) this.$router.replace({ query: { ...this.$route.query, batch: id } })
      } catch (e) {
        this.$toast.error(e)
      }
    },
    async refreshDetail() {
      if (!this.detail) return
      try {
        const { data } = await axios.get(`/api/sms/batches/${this.detail.batch.id}`, this.auth)
        this.detail = data
        const row = this.batches.find(b => b.id === data.batch.id)
        if (row) row.counts = data.counts
      } catch (e) { /* ignore */ }
    },
    closeDetail() {
      this.detail = null
      const { batch, ...rest } = this.$route.query
      this.$router.replace({ query: rest })
    },
    onKeydown(e) {
      if (e.key === 'Escape' && this.detail) this.closeDetail()
    },
    async retry() {
      const n = this.detail.counts.failed
      if (!confirm(`Send the ${n} failed message${n === 1 ? '' : 's'} again? This uses SMS credit.`)) return
      this.retrying = true
      try {
        const { data } = await axios.post(`/api/sms/batches/${this.detail.batch.id}/retry`, {}, this.auth)
        this.$toast.info(`Sending ${data.total} message${data.total === 1 ? '' : 's'} again…`)
        this.source = ''
        await this.load()
        setTimeout(() => this.openBatch(data.batchId), 1500)
      } catch (e) {
        this.$toast.error(e)
      } finally {
        this.retrying = false
      }
    },
    segments(c) {
      if (!c || !c.total) return []
      return ['delivered', 'sent', 'pending', 'failed', 'skipped'].map(key => ({ key, pct: (c[key] / c.total) * 100 })).filter(x => x.pct > 0)
    },
    aria(c) {
      return `${c.delivered} delivered, ${c.sent} sent, ${c.pending} sending, ${c.failed} failed, ${c.skipped} skipped`
    },
    fmt(d) {
      return new Date(d).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    },
    fmtTime(d) {
      const date = new Date(d)
      return date.toDateString() === new Date().toDateString()
        ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
        : this.fmt(d)
    }
  }
}
</script>

<style scoped>
.min-w-0 { min-width: 0; }
.empty-state { text-align: center; padding: 2.5rem 1rem; color: var(--ggc-text-3); }
.empty-state .bi { font-size: 1.8rem; display: block; margin-bottom: .4rem; }
.empty-state p { margin: 0; font-size: .88rem; }
.legend { display: flex; flex-wrap: wrap; gap: .4rem 1rem; color: var(--ggc-text-2); }
.batch-row { cursor: pointer; }
.label-cell { max-width: 320px; }
.delivery-bar { display: flex; height: 8px; border-radius: 6px; overflow: hidden; background: #eef1f6; }
.delivery-bar.big { height: 12px; margin: .9rem 0 .6rem; }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: .3rem; }
.seg-delivered { background: #16a34a; }
.seg-sent { background: #60a5fa; }
.seg-pending { background: #cbd5e1; }
.seg-failed { background: #dc2626; }
.seg-skipped { background: #f59e0b; }

.rp-backdrop { position: fixed; inset: 0; z-index: 1060; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(15, 23, 42, .45); }
.rp-card { width: 100%; max-width: 680px; max-height: 92vh; overflow-y: auto; background: #fff; border-radius: 16px; padding: 1.2rem 1.35rem; box-shadow: 0 20px 50px rgba(15, 23, 42, .25); }
.rp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
.rp-head h2 { font-size: 1.05rem; margin: 0; overflow-wrap: anywhere; }
.status-filters { display: flex; flex-wrap: wrap; gap: .35rem; margin-bottom: .75rem; }
.sf { border: 1px solid var(--ggc-border); background: #fff; border-radius: 999px; padding: .2rem .65rem; font-size: .78rem; color: var(--ggc-text-2); }
.sf.active { border-color: #2563eb; background: #eef4ff; color: #1d4ed8; }
.search { max-width: 240px; }
.msg-list { list-style: none; padding: 0; margin: 0; }
.msg-list li { padding: .55rem 0; border-bottom: 1px solid var(--ggc-border); }
.msg-list li:last-child { border-bottom: 0; }
.msg-text { white-space: pre-wrap; margin: .3rem 0 0; padding: .45rem .6rem; background: #f6f8fc; border-radius: 8px; }
@media (max-width: 575px) {
  .rp-backdrop { align-items: flex-end; padding: 0; }
  .rp-card { max-width: none; border-radius: 16px 16px 0 0; }
}
</style>

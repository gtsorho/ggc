<template>
    <div class="m-2">
        <div class="d-flex justify-content-between align-items-center">
            <h4 class="mb-0">Send Message</h4>
            <small class="text-secondary">To {{ selectedMembers.length }} member{{ selectedMembers.length === 1 ? '' : 's' }}</small>
        </div>
        <hr>

        <div class="d-flex justify-content-between align-items-center mb-1">
            <label for="smsTemplate" class="form-label mb-0">Use a template</label>
            <router-link :to="{ name: 'templates' }" class="small">Manage templates</router-link>
        </div>
        <select id="smsTemplate" v-model="templateId" class="form-select form-select-sm mb-3"
                :disabled="loadingTemplates" @change="applyTemplate">
            <option :value="null">{{ loadingTemplates ? 'Loading templates…' : (templates.length ? '— Choose a template —' : 'No templates yet') }}</option>
            <option v-for="t in templates" :key="t.id" :value="t.id">{{ t.title }}</option>
        </select>

        <label for="smsMessage" class="form-label">Message</label>
        <div class="d-flex flex-wrap gap-1 mb-2" role="group" aria-label="Insert a variable">
            <small class="text-secondary me-1 align-self-center">Insert:</small>
            <button v-for="v in variables" :key="v.key" type="button" class="var-chip"
                    :title="`Inserts ${v.example}`" @click="insertVariable(v.key)">
                {{ v.label }}
            </button>
        </div>
        <textarea id="smsMessage" ref="textarea" v-model="message" class="form-control" rows="5"
                  style="font-size:13px" :maxlength="hardLimit"
                  placeholder="e.g. Hello {first_name}, see you at church on Sunday!"></textarea>
        <div v-if="unknownVariables.length" class="small text-danger mt-1">
            Unknown variable{{ unknownVariables.length > 1 ? 's' : '' }}: {{ unknownVariables.join(', ') }}.
            Use the buttons above.
        </div>

        <div class="d-flex justify-content-between align-items-center mt-3 mb-1">
            <p class="m-0" style="font-size:14px">
                Preview<span v-if="previewMember"> for <strong>{{ previewMember.name }}</strong></span>
            </p>
            <div v-if="selectedMembers.length > 1" class="btn-group btn-group-sm">
                <button type="button" class="btn btn-outline-secondary" aria-label="Previous member" @click="step(-1)">
                    <i class="bi bi-chevron-left"></i>
                </button>
                <button type="button" class="btn btn-outline-secondary" aria-label="Next member" @click="step(1)">
                    <i class="bi bi-chevron-right"></i>
                </button>
            </div>
        </div>
        <div class="p-3 border border-warning rounded-1">
            <p class="mb-2" style="font-size:12px; white-space: pre-line;">{{ preview || '…' }}</p>
            <p class="mb-0 text-end" style="font-size:11px" :class="{ 'text-warning-emphasis fw-semibold': stats.parts > 1 }">
                {{ stats.longest }} characters (longest message) · {{ stats.parts }} SMS{{ stats.parts > 1 ? ' each — charged per part' : '' }}
            </p>
        </div>

        <div class="d-flex justify-content-end flex-wrap gap-2 my-3">
            <button type="button" class="btn btn-sm btn-outline-secondary"
                    :disabled="savingTemplate || !canSaveTemplate" @click="saveAsTemplate">
                <span v-if="savingTemplate" class="spinner-border spinner-border-sm me-1"></span>
                <i v-else class="bi bi-bookmark-plus me-1"></i>Save as template
            </button>
            <button type="button" class="btn btn-sm btn-outline-warning"
                    :disabled="sending || !canSend" @click="sendMessage">
                <span v-if="sending" class="spinner-border spinner-border-sm me-1"></span>
                {{ sending ? 'Sending…' : 'Send message' }}
            </button>
        </div>

        <!-- Delivery of the last send -->
        <div v-if="lastBatch" class="delivery-box">
            <div class="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                <strong class="small">Last send: {{ lastBatch.counts.total }} message{{ lastBatch.counts.total === 1 ? '' : 's' }}</strong>
                <router-link :to="{ name: 'messages', query: { batch: lastBatch.id } }" class="small">Full report</router-link>
            </div>
            <div class="delivery-bar mt-2" role="img" :aria-label="deliveryAria">
                <span v-for="seg in deliverySegments" :key="seg.key" :class="`seg-${seg.key}`" :style="{ width: seg.pct + '%' }"></span>
            </div>
            <div class="small mt-1 d-flex flex-wrap gap-3">
                <span v-if="lastBatch.counts.pending"><span class="dot seg-pending"></span>{{ lastBatch.counts.pending }} sending</span>
                <span><span class="dot seg-sent"></span>{{ lastBatch.counts.sent }} sent</span>
                <span><span class="dot seg-delivered"></span>{{ lastBatch.counts.delivered }} delivered</span>
                <span v-if="lastBatch.counts.failed" class="text-danger"><span class="dot seg-failed"></span>{{ lastBatch.counts.failed }} failed</span>
                <span v-if="lastBatch.counts.skipped" class="text-secondary"><span class="dot seg-skipped"></span>{{ lastBatch.counts.skipped }} skipped</span>
            </div>
        </div>
    </div>
</template>
<script>
import axios from 'axios'
import { getToken } from '../utils/auth'
import { VARIABLES, SAMPLE_MEMBER, renderTemplate, unknownVariables, smsParts } from '../utils/messageTemplate'

export default {
    props: ['selectedMembers'],
    data() {
        return {
            sending: false,
            lastBatch: null,   // { id, counts } of the last send, refreshed while sending
            pollTimer: null,
            message: '',
            previewIndex: 0,
            hardLimit: 612, // 4 SMS parts
            token: null,
            // {key} placeholders shown as "Insert" buttons
            variables: VARIABLES,
            templates: [],
            templateId: null,
            loadingTemplates: false,
            savingTemplate: false,
        }
    },
    beforeUnmount() {
        clearTimeout(this.pollTimer)
    },
    created() {
        this.token = getToken()
        this.loadTemplates()
    },
    computed: {
        deliverySegments() {
            const c = this.lastBatch ? this.lastBatch.counts : null
            if (!c || !c.total) return []
            return ['delivered', 'sent', 'pending', 'failed', 'skipped']
                .map(key => ({ key, pct: (c[key] / c.total) * 100 }))
                .filter(x => x.pct > 0)
        },
        deliveryAria() {
            const c = this.lastBatch ? this.lastBatch.counts : {}
            return `${c.delivered || 0} delivered, ${c.sent || 0} sent, ${c.pending || 0} sending, ${c.failed || 0} failed, ${c.skipped || 0} skipped`
        },
        // {something} that isn't a known variable — blocks sending so members
        // never receive a literal "{frist_name}"
        unknownVariables() {
            return unknownVariables(this.message)
        },
        previewMember() {
            if (!this.selectedMembers.length) return null
            return this.selectedMembers[this.previewIndex % this.selectedMembers.length]
        },
        preview() {
            return this.render(this.previewMember || SAMPLE_MEMBER)
        },
        // Size of the longest personalised message, and how many SMS parts it needs
        stats() {
            const members = this.selectedMembers.length ? this.selectedMembers : [null]
            let longest = 0
            let parts = 0
            for (const m of members) {
                const text = m ? this.render(m) : this.preview
                longest = Math.max(longest, text.length)
                parts = Math.max(parts, smsParts(text))
            }
            return { longest, parts }
        },
        canSend() {
            return this.selectedMembers.length > 0 && this.message.trim().length > 0 && !this.unknownVariables.length
        },
        canSaveTemplate() {
            return this.message.trim().length > 0 && !this.unknownVariables.length
        },
    },
    watch: {
        selectedMembers() { this.previewIndex = 0 }
    },
    methods: {
        // Replaces {variables} (and the old [name] tag) with this member's details
        render(member) {
            return renderTemplate(this.message, member)
        },
        authHeaders() {
            return { headers: { 'Accept': 'application/json', 'Authorization': `Bearer ${this.token}` } }
        },
        async loadTemplates() {
            this.loadingTemplates = true
            try {
                const { data } = await axios.get('/api/templates', this.authHeaders())
                this.templates = Array.isArray(data) ? data : []
            } catch (error) {
                this.$toast.error(error)
            } finally {
                this.loadingTemplates = false
            }
        },
        applyTemplate() {
            const template = this.templates.find(t => t.id === this.templateId)
            // Reset so picking the same template again still fires @change
            this.templateId = null
            if (!template) return
            if (this.message.trim() && this.message !== template.body &&
                !confirm(`Replace your message with the "${template.title}" template?`)) return
            this.message = template.body
            this.$nextTick(() => { if (this.$refs.textarea) this.$refs.textarea.focus() })
        },
        async saveAsTemplate() {
            if (!this.canSaveTemplate) return
            const input = prompt('Name this template')
            if (input == null) return
            const title = input.trim()
            if (!title) return this.$toast.error('Please enter a title for the template.')
            this.savingTemplate = true
            try {
                await axios.post('/api/templates', { title, body: this.message.trim() }, this.authHeaders())
                this.$toast.success(`Saved as template "${title}"`)
                await this.loadTemplates()
            } catch (error) {
                this.$toast.error(error)
            } finally {
                this.savingTemplate = false
            }
        },
        insertVariable(key) {
            const el = this.$refs.textarea
            const tag = `{${key}}`
            const start = el ? el.selectionStart : this.message.length
            const end = el ? el.selectionEnd : this.message.length
            this.message = this.message.slice(0, start) + tag + this.message.slice(end)
            this.$nextTick(() => {
                if (!el) return
                el.focus()
                el.selectionStart = el.selectionEnd = start + tag.length
            })
        },
        step(delta) {
            const n = this.selectedMembers.length
            this.previewIndex = ((this.previewIndex + delta) % n + n) % n
        },
        // Sends to all selected members as one batch; the server personalises
        // each message and records its delivery status.
        async sendMessage() {
            const members = [...this.selectedMembers]
            if (!confirm(`Send this message to ${members.length} member${members.length === 1 ? '' : 's'}? This uses SMS credit.`)) return
            this.sending = true
            try {
                const { data } = await axios.post('/api/sms/send', {
                    memberIds: members.map(m => m.id),
                    body: this.message.trim()
                }, this.authHeaders())
                this.lastBatch = { id: data.batchId, counts: { total: data.total, pending: data.total, sent: 0, delivered: 0, failed: 0, skipped: 0 } }
                this.$toast.info(`Sending to ${data.total} member${data.total === 1 ? '' : 's'}…`)
                this.message = ''
                this.pollBatch(0)
            } catch (error) {
                this.$toast.error(error)
                this.sending = false
            }
        },
        // Follows the batch until everything is handed over, then a little longer for delivery reports
        async pollBatch(round) {
            clearTimeout(this.pollTimer)
            if (!this.lastBatch) return
            try {
                const { data } = await axios.get(`/api/sms/batches/${this.lastBatch.id}`, this.authHeaders())
                this.lastBatch = { id: data.batch.id, counts: data.counts }
                const c = data.counts
                if (this.sending && !c.pending) {
                    this.sending = false
                    if (c.failed || c.skipped) {
                        this.$toast.error(`${c.sent + c.delivered} sent, ${c.failed} failed, ${c.skipped} skipped. See the report for details.`, 9000)
                    } else {
                        this.$toast.success(`Message sent to ${c.sent + c.delivered} member${c.sent + c.delivered === 1 ? '' : 's'}`)
                    }
                }
            } catch (e) { /* keep trying */ }
            // every 2s while sending, then every 15s for 5 minutes to pick up delivery reports
            const stillSending = this.sending
            if (stillSending || round < 20) this.pollTimer = setTimeout(() => this.pollBatch(stillSending ? round : round + 1), stillSending ? 2000 : 15000)
        },
    },
}
</script>
<style scoped>
.delivery-box { border: 1px solid var(--ggc-border); border-radius: 10px; padding: .65rem .8rem; }
.delivery-bar { display: flex; height: 8px; border-radius: 6px; overflow: hidden; background: #eef1f6; }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: .3rem; }
.seg-delivered { background: #16a34a; }
.seg-sent { background: #60a5fa; }
.seg-pending { background: #cbd5e1; }
.seg-failed { background: #dc2626; }
.seg-skipped { background: #f59e0b; }
.var-chip {
    border: 1px solid var(--ggc-border);
    background: var(--ggc-surface-2);
    color: var(--ggc-text-2);
    border-radius: 999px;
    padding: .1rem .6rem;
    font-size: .75rem;
    font-weight: 500;
    transition: background-color .15s ease, border-color .15s ease;
}
.var-chip:hover {
    background: var(--ggc-gold-100);
    border-color: var(--ggc-gold-500);
    color: var(--ggc-text);
}
</style>

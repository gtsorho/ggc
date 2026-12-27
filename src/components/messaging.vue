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
                {{ sending ? `Sending ${progress}/${selectedMembers.length}…` : 'Send message' }}
            </button>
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
            progress: 0,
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
    created() {
        this.token = getToken()
        this.loadTemplates()
    },
    computed: {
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
        async sendMessage() {
            const members = [...this.selectedMembers]
            this.sending = true
            this.progress = 0

            // One request per member so each gets their personalised text.
            // allSettled: one bad number shouldn't stop everyone else's message.
            const results = await Promise.allSettled(members.map(member =>
                axios.post('/api/members/send', {
                    recipient: member.phone,
                    message: this.render(member),
                }, this.authHeaders()).finally(() => { this.progress++ })
            ))

            const failed = results
                .map((r, i) => ({ r, member: members[i] }))
                .filter(x => x.r.status === 'rejected')
            const sent = members.length - failed.length

            if (sent) this.$toast.success(`Message sent to ${sent} member${sent === 1 ? '' : 's'}`)
            if (failed.length) {
                const first = failed[0]
                const reason = first.r.reason && first.r.reason.response && first.r.reason.response.data
                const why = typeof reason === 'string' ? reason : (reason && reason.message) || 'failed'
                const others = failed.length > 1 ? ` (+${failed.length - 1} more)` : ''
                this.$toast.error(`Not sent to ${first.member.name}${others}: ${why}`, 9000)
            }
            if (!failed.length) this.message = ''
            this.sending = false
        },
    },
}
</script>
<style scoped>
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

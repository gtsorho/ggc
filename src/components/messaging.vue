<template>
    <div class="m-2">
        <div class="d-flex justify-content-between align-items-center">
            <h4 class="mb-0">Send Message</h4>
            <small class="text-secondary">To {{ selectedMembers.length }} member{{ selectedMembers.length === 1 ? '' : 's' }}</small>
        </div>
        <hr>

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

        <button class="btn btn-sm btn-outline-warning my-3 float-end"
                :disabled="sending || !canSend" @click="sendMessage">
            <span v-if="sending" class="spinner-border spinner-border-sm me-1"></span>
            {{ sending ? `Sending ${progress}/${selectedMembers.length}…` : 'Send message' }}
        </button>
    </div>
</template>
<script>
import axios from 'axios'
import { CHURCH } from '../utils/map'

// Values that mean "nothing" on a member record
const EMPTY = new Set(['', 'n/a', 'na', 'null', 'undefined'])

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
            // {key} placeholders; value(member) gives the text for one member
            variables: [
                { key: 'first_name', label: 'First name', example: 'Kwame', value: m => String(m.name || '').trim().split(/\s+/)[0] },
                { key: 'name', label: 'Full name', example: 'Kwame Mensah', value: m => m.name },
                { key: 'phone', label: 'Phone', example: '0244123456', value: m => m.phone },
                { key: 'ministry', label: 'Ministry', example: 'youth', value: m => m.ministry },
                { key: 'cell', label: 'Cell', example: 'glory chapel', value: m => m.cell },
                { key: 'department', label: 'Department', example: 'music', value: m => m.department },
                { key: 'location', label: 'Location', example: 'Klagon', value: m => m.location },
                { key: 'church', label: 'Church', example: CHURCH.name, value: () => CHURCH.name },
            ]
        }
    },
    created() {
        this.token = this.getCookie('token')
    },
    computed: {
        variableMap() {
            return Object.fromEntries(this.variables.map(v => [v.key, v]))
        },
        // {something} that isn't a known variable — blocks sending so members
        // never receive a literal "{frist_name}"
        unknownVariables() {
            const found = this.message.match(/\{[^{}\s]*\}/g) || []
            return [...new Set(found)].filter(t => !this.variableMap[t.slice(1, -1).toLowerCase()])
        },
        previewMember() {
            if (!this.selectedMembers.length) return null
            return this.selectedMembers[this.previewIndex % this.selectedMembers.length]
        },
        preview() {
            const sample = this.previewMember || { name: 'Joyce Owusu', phone: '0244123456', ministry: 'women', cell: 'kodesh', department: 'music', location: 'Klagon' }
            return this.render(sample)
        },
        // Size of the longest personalised message, and how many SMS parts it needs
        stats() {
            const members = this.selectedMembers.length ? this.selectedMembers : [null]
            let longest = 0
            let unicode = false
            for (const m of members) {
                const text = m ? this.render(m) : this.preview
                longest = Math.max(longest, text.length)
                if (/[^\x00-\x7F]/.test(text)) unicode = true
            }
            // GSM: 160 single / 153 per part. Unicode (emoji, accents): 70 / 67.
            const [single, multi] = unicode ? [70, 67] : [160, 153]
            const parts = longest === 0 ? 0 : longest <= single ? 1 : Math.ceil(longest / multi)
            return { longest, parts }
        },
        canSend() {
            return this.selectedMembers.length > 0 && this.message.trim().length > 0 && !this.unknownVariables.length
        }
    },
    watch: {
        selectedMembers() { this.previewIndex = 0 }
    },
    methods: {
        // Replaces {variables} (and the old [name] tag) with this member's details
        render(member) {
            return this.message
                .replace(/\[name\]/gi, '{first_name}')
                .replace(/\{([^{}\s]*)\}/g, (match, key) => {
                    const v = this.variableMap[key.toLowerCase()]
                    if (!v) return match
                    const value = v.value(member)
                    return value == null || EMPTY.has(String(value).trim().toLowerCase()) ? '' : String(value)
                })
                .replace(/[ \t]{2,}/g, ' ') // tidy gaps left by empty values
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
                }, {
                    headers: { 'Accept': 'application/json', 'Authorization': `Bearer ${this.token}` }
                }).finally(() => { this.progress++ })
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
        getCookie(cname) {
            const name = cname + '='
            for (let c of document.cookie.split(';')) {
                c = c.trim()
                if (c.indexOf(name) === 0) return c.substring(name.length)
            }
            return ''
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

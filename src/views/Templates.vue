<template>
  <div class="container-fluid py-2">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h4 class="mb-0">Message Templates</h4>
        <small class="text-secondary">Reusable SMS texts. Variables like {first_name} are filled in for each member.</small>
      </div>
      <button type="button" class="btn btn-sm btn-warning" @click="newTemplate">
        <i class="bi bi-plus-lg me-1"></i>New template
      </button>
    </div>

    <div class="row g-3">
      <!-- List -->
      <div class="col-12 col-lg-5 col-xl-4">
        <div class="cardBg p-3 h-100">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <h6 class="mb-0">Templates</h6>
            <small class="text-secondary">{{ templates.length }}</small>
          </div>

          <div v-if="loading" class="text-center text-secondary py-4">
            <span class="spinner-border spinner-border-sm me-1"></span> Loading…
          </div>
          <div v-else-if="!templates.length" class="text-center text-secondary py-4 small">
            No templates yet. Create one with the editor.
          </div>
          <ul v-else class="list-unstyled mb-0 template-list">
            <li v-for="t in templates" :key="t.id" class="template-item"
                :class="{ active: editingId === t.id }">
              <button type="button" class="template-main" @click="edit(t)">
                <span class="fw-semibold d-block text-truncate">{{ t.title }}</span>
                <small class="text-secondary d-block text-truncate">{{ firstLine(t.body) }}</small>
              </button>
              <div class="d-flex gap-1 flex-shrink-0">
                <button type="button" class="btn btn-sm btn-outline-secondary" title="Edit"
                        :aria-label="`Edit ${t.title}`" @click="edit(t)">
                  <i class="bi bi-pencil"></i>
                </button>
                <button type="button" class="btn btn-sm btn-outline-danger" title="Delete"
                        :aria-label="`Delete ${t.title}`" :disabled="deletingId === t.id" @click="remove(t)">
                  <span v-if="deletingId === t.id" class="spinner-border spinner-border-sm"></span>
                  <i v-else class="bi bi-trash"></i>
                </button>
              </div>
            </li>
          </ul>
        </div>
      </div>

      <!-- Editor -->
      <div class="col-12 col-lg-7 col-xl-8">
        <form class="cardBg p-3 p-md-4" @submit.prevent="save">
          <h6 class="mb-3">{{ editingId ? 'Edit template' : 'New template' }}</h6>

          <label for="tplTitle" class="form-label">Title</label>
          <input id="tplTitle" v-model="form.title" type="text" class="form-control form-control-sm mb-3"
                 :maxlength="maxTitle" placeholder="e.g. Birthday wishes" required>

          <label for="tplBody" class="form-label">Message</label>
          <div class="d-flex flex-wrap gap-1 mb-2" role="group" aria-label="Insert a variable">
            <small class="text-secondary me-1 align-self-center">Insert:</small>
            <button v-for="v in variables" :key="v.key" type="button" class="var-chip"
                    :title="`Inserts ${v.example}`" @click="insertVariable(v.key)">
              {{ v.label }}
            </button>
          </div>
          <textarea id="tplBody" ref="textarea" v-model="form.body" class="form-control" rows="6"
                    style="font-size:13px" :maxlength="maxBody"
                    placeholder="e.g. Hello {first_name}, see you at church on Sunday!"></textarea>
          <div class="d-flex justify-content-between small mt-1">
            <span v-if="unknown.length" class="text-danger">
              Unknown variable{{ unknown.length > 1 ? 's' : '' }}: {{ unknown.join(', ') }}. Use the buttons above.
            </span>
            <span v-else></span>
            <span class="text-secondary text-nowrap ms-2">{{ form.body.length }}/{{ maxBody }}</span>
          </div>

          <p class="mt-3 mb-1" style="font-size:14px">Preview <small class="text-secondary">(for {{ sample.name }})</small></p>
          <div class="p-3 border border-warning rounded-1">
            <p class="mb-2" style="font-size:12px; white-space: pre-line;">{{ preview || '…' }}</p>
            <p class="mb-0 text-end" style="font-size:11px" :class="{ 'text-warning-emphasis fw-semibold': parts > 1 }">
              {{ preview.length }} characters · {{ parts }} SMS{{ parts > 1 ? ' — charged per part' : '' }}
            </p>
          </div>

          <div class="d-flex justify-content-end gap-2 mt-3">
            <button v-if="editingId || form.title || form.body" type="button" class="btn btn-sm btn-outline-secondary"
                    :disabled="saving" @click="newTemplate">
              Cancel
            </button>
            <button type="submit" class="btn btn-sm btn-warning" :disabled="!canSave">
              <span v-if="saving" class="spinner-border spinner-border-sm me-1"></span>
              {{ editingId ? 'Save changes' : 'Save template' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import { getToken } from '../utils/auth'
import { VARIABLES, SAMPLE_MEMBER, renderTemplate, unknownVariables, smsParts } from '../utils/messageTemplate'

export default {
  name: 'Templates',
  data() {
    return {
      templates: [],
      loading: false,
      saving: false,
      deletingId: null,
      editingId: null,
      form: { title: '', body: '' },
      variables: VARIABLES,
      sample: SAMPLE_MEMBER,
      maxTitle: 100,
      maxBody: 612,
    }
  },
  computed: {
    unknown() { return unknownVariables(this.form.body) },
    preview() { return renderTemplate(this.form.body, this.sample) },
    parts() { return smsParts(this.preview) },
    canSave() {
      return !this.saving && this.form.title.trim().length > 0 && this.form.body.trim().length > 0 && !this.unknown.length
    },
  },
  created() {
    this.load()
  },
  methods: {
    headers() {
      return { headers: { Authorization: `Bearer ${getToken()}` } }
    },
    async load() {
      this.loading = true
      try {
        const { data } = await axios.get('/api/templates', this.headers())
        this.templates = data
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.loading = false
      }
    },
    firstLine(body) {
      return String(body || '').split(/\r?\n/).find(l => l.trim()) || ''
    },
    newTemplate() {
      this.editingId = null
      this.form = { title: '', body: '' }
    },
    edit(t) {
      this.editingId = t.id
      this.form = { title: t.title, body: t.body }
    },
    insertVariable(key) {
      const el = this.$refs.textarea
      const tag = `{${key}}`
      const body = this.form.body
      const start = el ? el.selectionStart : body.length
      const end = el ? el.selectionEnd : body.length
      this.form.body = body.slice(0, start) + tag + body.slice(end)
      this.$nextTick(() => {
        if (!el) return
        el.focus()
        el.selectionStart = el.selectionEnd = start + tag.length
      })
    },
    async save() {
      if (!this.canSave) return
      this.saving = true
      const payload = { title: this.form.title.trim(), body: this.form.body.trim() }
      try {
        if (this.editingId) {
          await axios.post(`/api/templates/update/${this.editingId}`, payload, this.headers())
          this.$toast.success(`Template "${payload.title}" updated`)
        } else {
          await axios.post('/api/templates', payload, this.headers())
          this.$toast.success(`Template "${payload.title}" created`)
        }
        this.newTemplate()
        await this.load()
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.saving = false
      }
    },
    async remove(t) {
      if (!confirm(`Delete the template "${t.title}"?`)) return
      this.deletingId = t.id
      try {
        await axios.delete(`/api/templates/delete/${t.id}`, this.headers())
        this.$toast.success(`Template "${t.title}" deleted`)
        if (this.editingId === t.id) this.newTemplate()
        await this.load()
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.deletingId = null
      }
    },
  },
}
</script>

<style scoped>
.template-list {
  max-height: 65vh;
  overflow-y: auto;
}
.template-item {
  display: flex;
  align-items: center;
  gap: .5rem;
  padding: .5rem .5rem .5rem .75rem;
  border: 1px solid var(--ggc-border);
  border-radius: var(--ggc-radius-sm);
  margin-bottom: .5rem;
  background: var(--ggc-surface);
  transition: border-color .15s ease, background-color .15s ease;
}
.template-item.active {
  border-color: var(--ggc-gold-500);
  background: var(--ggc-gold-100);
}
.template-main {
  flex: 1;
  min-width: 0;
  text-align: left;
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--ggc-text);
}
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

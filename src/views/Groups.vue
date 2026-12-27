<template>
  <div class="container-fluid px-0">
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <p class="text-secondary small mb-0">
        Departments, ministries and cells that members can be placed in. Renaming a group also updates its members.
      </p>
      <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="loading" @click="load">
        <i class="bi bi-arrow-clockwise"></i> Refresh
      </button>
    </div>

    <div class="row g-3">
      <div v-for="t in types" :key="t.type" class="col-12 col-lg-4">
        <div class="cardBg group-panel h-100">
          <div class="d-flex align-items-center justify-content-between mb-3">
            <h6 class="mb-0"><i class="bi me-1" :class="t.icon"></i> {{ t.title }}</h6>
            <span class="chip chip-info">{{ byType[t.type].length }}</span>
          </div>

          <form class="d-flex gap-2 mb-3" @submit.prevent="addGroup(t.type)">
            <input v-model="newName[t.type]" type="text" maxlength="100" class="form-control form-control-sm"
                   :placeholder="`New ${t.label} name`" :aria-label="`New ${t.label} name`">
            <button type="submit" class="btn btn-sm btn-primary text-nowrap"
                    :disabled="busy === `add-${t.type}` || !String(newName[t.type] || '').trim()">
              <span v-if="busy === `add-${t.type}`" class="spinner-border spinner-border-sm"></span>
              <i v-else class="bi bi-plus-lg"></i> Add
            </button>
          </form>

          <div v-if="loading && !groups.length" class="text-secondary small py-2">Loading…</div>
          <div v-else-if="!byType[t.type].length" class="text-secondary small py-2">No {{ t.plural }} yet.</div>

          <ul class="list-unstyled mb-0 group-list">
            <li v-for="g in byType[t.type]" :key="g.id" class="group-item">
              <!-- Rename -->
              <form v-if="editingId === g.id" class="d-flex gap-2 align-items-center" @submit.prevent="saveRename(g)">
                <input ref="editInput" v-model="editName" type="text" maxlength="100"
                       class="form-control form-control-sm" aria-label="New name" @keydown.esc="cancelEdit">
                <button type="submit" class="btn btn-sm btn-success" title="Save" :disabled="busy === `edit-${g.id}`">
                  <span v-if="busy === `edit-${g.id}`" class="spinner-border spinner-border-sm"></span>
                  <i v-else class="bi bi-check-lg"></i>
                </button>
                <button type="button" class="btn btn-sm btn-outline-secondary" title="Cancel" @click="cancelEdit">
                  <i class="bi bi-x-lg"></i>
                </button>
              </form>

              <!-- Display -->
              <div v-else class="d-flex align-items-center gap-2">
                <span class="group-name flex-grow-1 text-break">{{ g.name }}</span>
                <span class="chip" :class="g.members ? 'chip-success' : 'chip-warning'"
                      :title="`${g.members} member${g.members === 1 ? '' : 's'}`">
                  <i class="bi bi-people"></i> {{ g.members }}
                </span>
                <button type="button" class="btn btn-sm btn-link icon-btn" title="Rename"
                        :disabled="!!busy" @click="startEdit(g)">
                  <i class="bi bi-pencil"></i>
                </button>
                <button type="button" class="btn btn-sm btn-link icon-btn text-danger" title="Delete"
                        :disabled="!!busy" @click="deleteGroup(g)">
                  <span v-if="busy === `del-${g.id}`" class="spinner-border spinner-border-sm"></span>
                  <i v-else class="bi bi-trash"></i>
                </button>
              </div>

              <!-- Group in use: choose where to move its members -->
              <div v-if="moving && moving.group.id === g.id" class="move-box mt-2">
                <p class="small mb-2">
                  <i class="bi bi-exclamation-triangle text-warning"></i> {{ moving.message }}
                </p>
                <div class="d-flex flex-wrap gap-2">
                  <select v-model="moving.target" class="form-select form-select-sm move-select" aria-label="Move members to">
                    <option :value="null" disabled>Move members to…</option>
                    <option v-for="opt in moveOptions(g)" :key="opt" :value="opt">{{ opt === 'N/A' ? 'N/A (none)' : opt }}</option>
                  </select>
                  <button type="button" class="btn btn-sm btn-danger text-nowrap"
                          :disabled="!moving.target || busy === `del-${g.id}`" @click="confirmMove(g)">
                    Move &amp; delete
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-secondary" @click="moving = null">Cancel</button>
                </div>
                <p v-if="!moveOptions(g).length" class="small text-danger mt-2 mb-0">
                  Add another {{ t.label }} first, so these members have somewhere to go.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import { getToken } from '../utils/auth'
import { invalidateGroups } from '../utils/groups'

const TYPES = [
  { type: 'department', label: 'department', plural: 'departments', title: 'Departments', icon: 'bi-diagram-3' },
  { type: 'ministry', label: 'ministry', plural: 'ministries', title: 'Ministries', icon: 'bi-people' },
  { type: 'cell', label: 'cell', plural: 'cells', title: 'Cells', icon: 'bi-house' }
]

export default {
  name: 'Groups',
  props: { navData: Object },
  data() {
    return {
      types: TYPES,
      groups: [],
      loading: false,
      busy: '',
      newName: { department: '', ministry: '', cell: '' },
      editingId: null,
      editName: '',
      moving: null // { group, message, target }
    }
  },
  computed: {
    auth() {
      return { headers: { Authorization: `Bearer ${getToken()}` } }
    },
    byType() {
      const out = { department: [], ministry: [], cell: [] }
      for (const g of this.groups) if (out[g.type]) out[g.type].push(g)
      for (const k in out) out[k].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
      return out
    }
  },
  created() {
    this.load()
  },
  methods: {
    async load() {
      this.loading = true
      try {
        const { data } = await axios.get('/api/groups/manage', this.auth)
        this.groups = data
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.loading = false
      }
    },
    changed() {
      invalidateGroups()
      return this.load()
    },
    labelOf(type) {
      return TYPES.find(t => t.type === type).label
    },

    async addGroup(type) {
      const name = String(this.newName[type] || '').trim()
      if (!name) return
      this.busy = `add-${type}`
      try {
        await axios.post('/api/groups', { type, name }, this.auth)
        this.$toast.success(`Added ${this.labelOf(type)} '${name}'`)
        this.newName[type] = ''
        await this.changed()
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.busy = ''
      }
    },

    startEdit(g) {
      this.moving = null
      this.editingId = g.id
      this.editName = g.name
      this.$nextTick(() => {
        const el = Array.isArray(this.$refs.editInput) ? this.$refs.editInput[0] : this.$refs.editInput
        if (el) { el.focus(); el.select() }
      })
    },
    cancelEdit() {
      this.editingId = null
      this.editName = ''
    },
    async saveRename(g) {
      const name = String(this.editName || '').trim()
      if (!name) return this.$toast.error('Please enter a name')
      if (name === g.name) return this.cancelEdit()
      this.busy = `edit-${g.id}`
      try {
        const { data } = await axios.post(`/api/groups/update/${g.id}`, { name }, this.auth)
        const n = data.membersUpdated || 0
        this.$toast.success(`Renamed to '${name}'` + (n ? ` · ${n} member${n === 1 ? '' : 's'} updated` : ''))
        this.cancelEdit()
        await this.changed()
      } catch (error) {
        this.$toast.error(error)
      } finally {
        this.busy = ''
      }
    },

    // Where members of a group can be moved: other groups of the same type,
    // plus 'N/A' for departments and cells (every member needs a ministry)
    moveOptions(g) {
      const others = this.byType[g.type].filter(o => o.id !== g.id).map(o => o.name)
      return g.type === 'ministry' ? others : [...others, 'N/A']
    },
    async deleteGroup(g) {
      this.cancelEdit()
      this.moving = null
      if (!window.confirm(`Delete the ${this.labelOf(g.type)} '${g.name}'?`)) return
      await this.sendDelete(g)
    },
    async confirmMove(g) {
      if (!this.moving || !this.moving.target) return
      await this.sendDelete(g, this.moving.target)
    },
    async sendDelete(g, reassign) {
      this.busy = `del-${g.id}`
      try {
        const query = reassign ? `?reassign=${encodeURIComponent(reassign)}` : ''
        const { data } = await axios.delete(`/api/groups/delete/${g.id}${query}`, this.auth)
        const n = data.membersMoved || 0
        this.$toast.success(`Deleted '${g.name}'` + (n ? ` · ${n} member${n === 1 ? '' : 's'} moved to '${reassign}'` : ''))
        this.moving = null
        await this.changed()
      } catch (error) {
        if (error.response && error.response.status === 409 && !reassign) {
          // In use: ask where to move its members, then retry
          this.moving = {
            group: g,
            message: typeof error.response.data === 'string' ? error.response.data : 'Members are in this group. Choose where to move them first.',
            target: null
          }
        } else {
          this.$toast.error(error)
        }
      } finally {
        this.busy = ''
      }
    }
  }
}
</script>

<style scoped>
.group-panel { padding: 1.25rem; }
.group-list { max-height: 60vh; overflow-y: auto; }
.group-item {
  padding: .5rem 0;
  border-top: 1px solid var(--ggc-border);
}
.group-item:first-child { border-top: 0; }
.group-name { font-weight: 500; }
.icon-btn { color: var(--ggc-text-2); padding: .15rem .35rem; text-decoration: none; }
.icon-btn:hover { color: var(--ggc-text); }
.move-box {
  background: var(--ggc-warning-soft);
  border: 1px solid var(--ggc-border);
  border-radius: var(--ggc-radius-sm);
  padding: .75rem;
}
.move-select { flex: 1 1 10rem; min-width: 0; }
@media (max-width: 991.98px) {
  .group-list { max-height: none; }
}
</style>

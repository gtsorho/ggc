<template>
  <div class="tf">
    <div class="tf-chips">
      <span class="small text-secondary me-1">Insert:</span>
      <button v-for="k in extra" :key="k" type="button" class="tf-chip extra" @click="insert(k)" :title="`e.g. ${sample[k]}`">{{ label(k) }}</button>
      <button v-for="v in common" :key="v.key" type="button" class="tf-chip" @click="insert(v.key)" :title="`e.g. ${v.example}`">{{ v.label }}</button>
    </div>
    <textarea :id="fieldId" ref="input" :value="modelValue" rows="3" maxlength="612" class="form-control form-control-sm"
              @input="$emit('update:modelValue', $event.target.value)"></textarea>
    <div class="d-flex justify-content-between small mt-1 gap-2">
      <span v-if="unknown.length" class="text-danger"><i class="bi bi-exclamation-triangle"></i> Unknown: {{ unknown.join(', ') }}</span>
      <span v-else class="text-secondary">Preview below uses sample details.</span>
      <span class="text-secondary text-nowrap">{{ (modelValue || '').length }}/612 · {{ parts }} SMS</span>
    </div>
    <div v-if="modelValue" class="tf-preview">{{ preview }}</div>
  </div>
</template>

<script>
import { VARIABLES, SAMPLE_MEMBER, renderTemplate, unknownVariables, smsParts } from '@/utils/messageTemplate'

const LABELS = { amount: 'Amount', date: 'Date', receipt_no: 'Receipt no.', age: 'Age', event: 'Event', time: 'Time' }
// The member variables most useful in automatic messages
const COMMON = ['first_name', 'name', 'portfolio', 'church']

export default {
  name: 'TemplateField',
  props: {
    modelValue: { type: String, default: '' },
    extra: { type: Array, default: () => [] },   // variables this message type adds
    sample: { type: Object, default: () => ({}) }, // sample values for them
    fieldId: { type: String, default: undefined }
  },
  emits: ['update:modelValue'],
  computed: {
    common() { return VARIABLES.filter(v => COMMON.includes(v.key)) },
    unknown() { return unknownVariables(this.modelValue || '', this.extra) },
    parts() { return smsParts(this.preview) },
    preview() { return renderTemplate(this.modelValue || '', SAMPLE_MEMBER, this.sample) }
  },
  methods: {
    label(k) { return LABELS[k] || k },
    insert(key) {
      const el = this.$refs.input
      const text = this.modelValue || ''
      const token = `{${key}}`
      const start = el ? el.selectionStart : text.length
      const end = el ? el.selectionEnd : text.length
      this.$emit('update:modelValue', text.slice(0, start) + token + text.slice(end))
      this.$nextTick(() => {
        if (!el) return
        el.focus()
        el.selectionStart = el.selectionEnd = start + token.length
      })
    }
  }
}
</script>

<style scoped>
.tf-chips { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem; margin-bottom: .4rem; }
.tf-chip { border: 1px solid #d6e3ff; background: #eef4ff; color: #2563eb; border-radius: 999px; padding: .05rem .55rem; font-size: .74rem; }
.tf-chip.extra { border-color: #f2d9a0; background: #fff6df; color: #b45309; }
.tf-chip:hover { filter: brightness(.96); }
.tf-preview { margin-top: .5rem; padding: .5rem .7rem; border-radius: 10px; background: #f6f8fc; border: 1px solid var(--ggc-border); font-size: .84rem; white-space: pre-wrap; }
</style>

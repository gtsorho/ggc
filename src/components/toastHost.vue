<template>
  <div class="toast-host" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="toast">
      <div v-for="t in items" :key="t.id" class="toast-card" :class="t.type"
           :role="t.type === 'error' ? 'alert' : 'status'">
        <i class="bi toast-icon" :class="icons[t.type]"></i>
        <div class="toast-body">
          <strong>{{ titles[t.type] }}</strong>
          <span>{{ t.message }}</span>
        </div>
        <button type="button" class="toast-close" aria-label="Dismiss" @click="dismiss(t.id)">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script>
import { toastState, dismiss } from '../utils/toast'

export default {
  name: 'toastHost',
  data() {
    return {
      icons: { success: 'bi-check-circle-fill', error: 'bi-exclamation-octagon-fill', info: 'bi-info-circle-fill' },
      titles: { success: 'Success', error: 'Error', info: 'Notice' }
    }
  },
  computed: {
    items() { return toastState.items }
  },
  methods: { dismiss }
}
</script>

<style scoped>
.toast-host {
  position: fixed;
  top: 1rem;
  right: 1rem;
  z-index: 3000;
  display: flex;
  flex-direction: column;
  gap: .6rem;
  width: min(380px, calc(100vw - 2rem));
  pointer-events: none;
}
.toast-card {
  pointer-events: auto;
  display: flex;
  align-items: flex-start;
  gap: .75rem;
  padding: .85rem 1rem;
  background: var(--ggc-surface);
  border: 1px solid var(--ggc-border);
  border-left: 4px solid var(--accent);
  border-radius: var(--ggc-radius);
  box-shadow: var(--ggc-shadow-lg);
  font-size: .85rem;
}
.toast-card.success { --accent: var(--ggc-success); --soft: var(--ggc-success-soft); }
.toast-card.error { --accent: var(--ggc-danger); --soft: var(--ggc-danger-soft); }
.toast-card.info { --accent: var(--ggc-info); --soft: var(--ggc-info-soft); }
.toast-icon {
  color: var(--accent);
  font-size: 1.15rem;
  line-height: 1.2;
}
.toast-body { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.toast-body strong { color: var(--ggc-text); font-weight: 650; }
.toast-body span { color: var(--ggc-text-2); overflow-wrap: anywhere; }
.toast-close {
  border: 0;
  background: transparent;
  color: var(--ggc-text-3);
  padding: 0 .15rem;
  line-height: 1;
}
.toast-close:hover { color: var(--ggc-text); }

.toast-enter-active, .toast-leave-active { transition: all .25s ease; }
.toast-enter-from { opacity: 0; transform: translateX(30px); }
.toast-leave-to { opacity: 0; transform: translateX(30px); }
.toast-leave-active { position: absolute; right: 0; width: 100%; }
@media (prefers-reduced-motion: reduce) {
  .toast-enter-active, .toast-leave-active { transition: none; }
}
</style>

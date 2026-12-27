<template>
  <RouterView />
  <ToastHost />
</template>

<script setup>
// Global styling lives in src/assets/theme.css (imported in main.js)
import ToastHost from './components/toastHost.vue'
</script>

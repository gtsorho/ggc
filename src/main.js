
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import axios from 'axios'
import { toast } from './utils/toast'
import { startStackTables } from './utils/stackTables'

// API host comes from VITE_API_URL in .env (empty = same origin)
axios.defaults.baseURL = import.meta.env.VITE_API_URL || ''

// When the server can't be reached there's no error.response, and every view
// reads error.response.data — give them a readable message instead of a crash.
axios.interceptors.response.use(null, error => {
  if (!error.response) {
    error.response = { status: 0, data: 'Cannot reach the server. Check your connection and try again.' }
  }
  return Promise.reject(error)
})

import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap';

import 'bootstrap-icons/font/bootstrap-icons.css'

import VueDatePicker from '@vuepic/vue-datepicker';
import '@vuepic/vue-datepicker/dist/main.css'

import 'leaflet/dist/leaflet.css'

// App-wide design system — must load after Bootstrap and the date picker CSS
import './assets/theme.css'

// Chart.js defaults so every chart matches the UI typography
import { Chart } from 'chart.js'
Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
Chart.defaults.color = '#64748b'
Chart.defaults.borderColor = '#eef1f6'

const app = createApp(App)

app.use(router)
app.component('VueDatePicker', VueDatePicker);
// this.$toast.success(...) / this.$toast.error(errorOrMessage) in any component
app.config.globalProperties.$toast = toast
app.mount('#app')

// Tables become stacked cards on phones (labels cells for the CSS in theme.css)
startStackTables()

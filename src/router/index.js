import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import Main from '@/views/Main.vue'
import Income from '@/views/Income.vue'
import Debt from '@/views/Dept.vue'
import Expense from '@/views/Expense.vue'
import Dashboard from '@/views/Dashboard.vue'
import Tithe from '@/views/Tithe.vue'
import Members from '@/views/Members.vue'
import Ledger from '@/views/Transactions.vue'
import Records from '@/views/Record.vue'
import Settings from '@/views/Settings.vue'
import Events from '@/views/Event.vue'
import NewMember from '@/views/NewMember.vue'
import EventListing from '../views/EventListing.vue'
import CheckIn from '@/views/CheckIn.vue'
import Attendance from '@/views/Attendance.vue'
import MemberMap from '@/views/MemberMap.vue'
import Groups from '@/views/Groups.vue'
import Templates from '@/views/Templates.vue'
import Overview from '@/views/Overview.vue'
import Schedules from '@/views/Schedules.vue'
import MessageReports from '@/views/MessageReports.vue'
import { getToken, loadUser, isAdmin, homeRoute } from '@/utils/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'login',
      component: HomeView
    },
    {
      path: '/newmember',
      name: 'newmember',
      component: NewMember
    },
    {
      // Public page opened from the entrance QR code
      path: '/checkin',
      name: 'checkin',
      component: CheckIn
    },
    {
      path: '/eventlist',
      name: 'eventlist',
      component: EventListing
    },
    {
      path: '/main',
      name: 'main',
      component: Main,
      children:[
        {
          path: 'incomes',
          name: 'incomes',
          component: Income
        },
        {
          path: 'ledgers',
          name: 'ledgers',
          component: Ledger
        },
        {
          path: 'debts',
          name: 'debts',
          component: Debt
        },
        {
          path: 'expenses',
          name: 'expenses',
          component: Expense
        },{
          path: 'dashboards',
          name: 'dashboards',
          component: Dashboard
        },
        {
          path: 'tithes',
          name: 'tithes',
          component: Tithe
        },
        {
          path: 'overview',
          name: 'overview',
          component: Overview
        },
        {
          path: 'members',
          name: 'members',
          component: Members
        },
        {
          path: 'records',
          name: 'records',
          component: Records
        },
        {
          path: 'events',
          name: 'events',
          component: Events
        },
        {
          path: 'attendance',
          name: 'attendance',
          component: Attendance
        },
        {
          path: 'membermap',
          name: 'membermap',
          component: MemberMap
        },
        {
          path: 'groups',
          name: 'groups',
          component: Groups
        },
        {
          path: 'templates',
          name: 'templates',
          component: Templates
        },
        {
          path: 'schedules',
          name: 'schedules',
          component: Schedules
        },
        {
          path: 'messages',
          name: 'messages',
          component: MessageReports
        },
        {
          path: 'settings',
          name: 'settings',
          component: Settings
        }
      ]
    }
  ]
})

// Pages officers can't open (finance, dashboard, settings). The server also
// refuses these APIs for officers — this just keeps them out of the pages.
const ADMIN_ONLY = new Set(['dashboards', 'incomes', 'tithes', 'debts', 'expenses', 'ledgers', 'records', 'settings'])

router.beforeEach(async (to) => {
  if (!to.path.startsWith('/main')) return true

  if (!getToken()) return { name: 'login' }
  const user = await loadUser()
  if (!user) return { name: 'login' } // expired/invalid token or deleted account

  if (to.name === 'main') return homeRoute()
  if (ADMIN_ONLY.has(to.name) && !isAdmin()) return homeRoute()
  return true
})

export default router

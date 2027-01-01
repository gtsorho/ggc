<template>
  <aside id="mySidenav" class="sidenav" :class="{ collapsed: !sidebarbool }" aria-label="Main navigation">
    <!-- Brand -->
    <div class="brand">
      <img src="../assets/logo.png" alt="GGC logo" class="brand-logo">
      <div v-if="sidebarbool" class="brand-text">
        <span class="brand-name">GGC</span>
        <span class="brand-sub">Church Management</span>
      </div>
      <button
        v-if="sidebarbool"
        class="icon-btn ms-auto"
        type="button"
        title="Collapse sidebar"
        aria-label="Collapse sidebar"
        @click="$emit('collapse')"
      >
        <i class="bi bi-chevron-double-left desktop-only"></i>
        <i class="bi bi-x-lg mobile-only"></i>
      </button>
    </div>

    <button
      v-if="!sidebarbool"
      class="icon-btn expand-btn"
      type="button"
      title="Expand sidebar"
      aria-label="Expand sidebar"
      @click="$emit('humburgerClick')"
    >
      <i class="bi bi-chevron-double-right"></i>
    </button>

    <!-- Navigation -->
    <nav class="nav-scroll">
      <div v-for="group in visibleGroups" :key="group.label" class="nav-group">
        <p v-if="sidebarbool" class="nav-group-label">{{ group.label }}</p>
        <div v-else class="nav-group-divider"></div>
        <router-link
          v-for="item in group.items"
          :key="item.route"
          :to="{ name: item.route }"
          class="nav_btn"
          :class="{ active: isActive(item.route) }"
          :title="!sidebarbool ? item.label : null"
          @click="$emit('navigate'); $emit('currentTab', item.label)"
        >
          <i class="bi" :class="item.icon"></i>
          <span v-if="sidebarbool" class="label">{{ item.label }}</span>
        </router-link>
      </div>
    </nav>

    <!-- Footer -->
    <div class="nav-footer">
      <router-link
        v-if="admin"
        :to="{ name: 'settings' }"
        class="nav_btn"
        :class="{ active: isActive('settings') }"
        :title="!sidebarbool ? 'Settings' : null"
        @click="$emit('navigate')"
      >
        <i class="bi bi-gear"></i>
        <span v-if="sidebarbool" class="label">Settings</span>
      </router-link>
      <router-link
        :to="{ name: 'login' }"
        class="nav_btn logout"
        :title="!sidebarbool ? 'Logout' : null"
        @click="logout()"
      >
        <i class="bi bi-box-arrow-left"></i>
        <span v-if="sidebarbool" class="label">Logout</span>
      </router-link>
    </div>
  </aside>
</template>
<script>
import { authState, clearUser } from '../utils/auth'

export default {
    name:'sidebar',
    props:[
      'sidebarVal'
    ],
    emits: [
      'humburgerClick',
      'collapse',
      'navigate',
      'currentTab'
    ],
    data() {
      return {
        groups: [
          {
            label: 'Overview',
            items: [
              { route: 'dashboards', label: 'Finance Dashboard', icon: 'bi-grid-1x2', adminOnly: true },
              { route: 'overview', label: 'People Overview', icon: 'bi-house-heart' },
            ]
          },
          {
            label: 'People',
            items: [
              { route: 'members', label: 'Members', icon: 'bi-people' },
              { route: 'membermap', label: 'Member Map', icon: 'bi-geo-alt' },
              { route: 'attendance', label: 'Attendance', icon: 'bi-qr-code-scan' },
              { route: 'groups', label: 'Groups', icon: 'bi-diagram-3' },
              { route: 'templates', label: 'Message Templates', icon: 'bi-chat-left-text' },
              { route: 'schedules', label: 'Scheduled Messages', icon: 'bi-alarm' },
              { route: 'messages', label: 'Message Reports', icon: 'bi-envelope-check' },
              { route: 'events', label: 'Events', icon: 'bi-calendar2-event' },
            ]
          },
          {
            label: 'Finance',
            adminOnly: true,
            items: [
              { route: 'incomes', label: 'Income', icon: 'bi-wallet2' },
              { route: 'tithes', label: 'Tithe', icon: 'bi-currency-exchange' },
              { route: 'debts', label: 'Debts', icon: 'bi-receipt' },
              { route: 'expenses', label: 'Expenses', icon: 'bi-cash-coin' },
              { route: 'ledgers', label: 'Ledger', icon: 'bi-journal-text' },
              { route: 'records', label: 'Records', icon: 'bi-card-list' },
            ]
          },
        ]
      }
    },
    computed: {
      sidebarbool() {
        return this.sidebarVal
      },
      admin() {
        return !!authState.user && authState.user.role === 'admin'
      },
      // Officers don't see the Dashboard or Finance sections
      visibleGroups() {
        return this.groups
          .filter(g => !g.adminOnly || this.admin)
          .map(g => ({ ...g, items: g.items.filter(i => !i.adminOnly || this.admin) }))
          .filter(g => g.items.length)
      }
    },
    methods: {
      isActive(routeName){
        return this.$route.name === routeName
      },
      logout(){
          this.setCookie('token', null)
          clearUser()
      },
      setCookie(cname, cvalue, exdays) {
        const d = new Date();
        d.setTime(d.getTime() + (exdays * 24 * 60 * 60 * 1000));
        let expires = "expires=" + d.toUTCString();
        document.cookie = cname + "=" + cvalue + ";"+ expires + ";path=/";
      },
    },
}
</script>
<style scoped>
.sidenav {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 1040;
  width: var(--ggc-sidebar-w);
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, var(--ggc-navy-800) 0%, var(--ggc-navy-900) 100%);
  color: #c7cce0;
  transition: width .25s ease;
  overflow: hidden;
  border-right: 1px solid rgba(255, 255, 255, .04);
}
.sidenav.collapsed { width: var(--ggc-sidebar-rail); }

/* Brand */
.brand {
  display: flex;
  align-items: center;
  gap: .7rem;
  height: var(--ggc-topbar-h);
  padding: 0 1rem;
  flex-shrink: 0;
  border-bottom: 1px solid rgba(255, 255, 255, .06);
}
.collapsed .brand { justify-content: center; padding: 0; }
.brand-logo {
  width: 38px;
  height: 38px;
  object-fit: contain;
  background: #fff;
  border-radius: 10px;
  padding: 3px;
  flex-shrink: 0;
}
.brand-text { display: flex; flex-direction: column; line-height: 1.15; white-space: nowrap; }
.brand-name { color: #fff; font-weight: 700; font-size: 1rem; letter-spacing: .02em; }
.brand-sub { color: #8f97b8; font-size: .72rem; }

.icon-btn {
  border: 0;
  background: transparent;
  color: #8f97b8;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color .15s ease, color .15s ease;
}
.icon-btn:hover { background: rgba(255, 255, 255, .08); color: #fff; }
.expand-btn { margin: .6rem auto 0; }

/* Nav */
.nav-scroll {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: .5rem .75rem;
  scrollbar-color: rgba(255,255,255,.15) transparent;
}
.collapsed .nav-scroll { padding: .5rem .6rem; }
.nav-group { margin-bottom: .35rem; }
.nav-group-label {
  font-size: .68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .09em;
  color: #6b7398;
  margin: .9rem .7rem .4rem;
}
.nav-group-divider { height: 1px; background: rgba(255, 255, 255, .07); margin: .7rem .3rem; }

.nav_btn {
  position: relative;
  display: flex;
  align-items: center;
  gap: .75rem;
  padding: .6rem .75rem;
  margin: 2px 0;
  border-radius: 10px;
  color: #b4bad3;
  text-decoration: none;
  font-size: .88rem;
  font-weight: 500;
  white-space: nowrap;
  transition: background-color .15s ease, color .15s ease;
}
.collapsed .nav_btn { justify-content: center; padding: .65rem 0; }
.nav_btn .bi { font-size: 1.05rem; line-height: 1; width: 20px; text-align: center; }
.nav_btn:hover { background: rgba(255, 255, 255, .06); color: #fff; }
.nav_btn.active {
  background: rgba(245, 180, 10, .12);
  color: var(--ggc-gold-400);
  font-weight: 600;
}
.nav_btn.active::before {
  content: '';
  position: absolute;
  left: -12px;
  top: 8px;
  bottom: 8px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--ggc-gold-500);
}
.collapsed .nav_btn.active::before { left: -10px; }

/* Footer */
.nav-footer {
  padding: .75rem;
  border-top: 1px solid rgba(255, 255, 255, .06);
  flex-shrink: 0;
}
.collapsed .nav-footer { padding: .75rem .6rem; }
.nav_btn.logout:hover { background: rgba(220, 38, 38, .15); color: #fca5a5; }

.mobile-only { display: none; }

/* Phones: off-canvas drawer that slides over the page (Main.vue adds the backdrop) */
@media (max-width: 767.98px) {
  .sidenav,
  .sidenav.collapsed {
    width: min(280px, 86vw);
    transform: translateX(0);
    transition: transform .25s ease, box-shadow .25s ease;
    box-shadow: var(--ggc-shadow-lg);
  }
  .sidenav.collapsed {
    transform: translateX(-100%);
    box-shadow: none;
    visibility: hidden;
    transition: transform .25s ease, visibility 0s linear .25s;
  }
  .desktop-only { display: none; }
  .mobile-only { display: inline-block; }
  .icon-btn { width: 40px; height: 40px; font-size: 1rem; }
  .nav_btn { padding: .75rem .8rem; font-size: .95rem; }
}
</style>

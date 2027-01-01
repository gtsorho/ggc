<template>
  <header class="topbar">
    <button class="topbar-btn" type="button" aria-label="Toggle sidebar" @click="$emit('changestate')">
      <i class="bi bi-list"></i>
    </button>

    <div class="topbar-title">
      <h1>{{ pageTitle }}</h1>
      <span>{{ todayLabel }}</span>
    </div>

    <form class="topbar-search" :class="{ open: showFilters }" role="search" @submit.prevent>
      <div class="form-check form-switch mb-0 date-switch" v-if="searchByDate">
        <input class="form-check-input" v-model="switchVal" type="checkbox" role="switch" @change="clearData" id="flexSwitchCheckDefault">
        <label class="form-check-label" for="flexSwitchCheckDefault">By date</label>
      </div>

      <VueDatePicker
        v-if="searchByDate && switchVal"
        v-model="searchVal.date"
        class="search-picker"
        placeholder="Pick a date"
        text-input
        auto-apply
        :enable-time-picker="false"
        @update:model-value="search()"
      />

      <div class="search-input" v-if="searchByText">
        <i class="bi bi-search"></i>
        <input type="search" placeholder="Search…" aria-label="Search" v-model="searchVal.searchValue" @keyup="search()" />
      </div>

      <VueDatePicker
        v-if="searchByRange && !switchVal"
        v-model="searchVal.range"
        class="search-picker search-picker-range"
        placeholder="Select a date range"
        range
        :multi-calendars="!isMobile"
        auto-apply
        :enable-time-picker="false"
        @update:model-value="search()"
      />
    </form>

    <div class="topbar-actions">
      <!-- Phones: search & date filters live behind this toggle to save vertical space -->
      <button
        v-if="hasFilters"
        class="topbar-btn filter-toggle"
        :class="{ active: showFilters }"
        type="button"
        :aria-expanded="showFilters"
        aria-label="Search and filters"
        @click="showFilters = !showFilters"
      >
        <i class="bi" :class="showFilters ? 'bi-x-lg' : 'bi-search'"></i>
        <span v-if="filtersActive && !showFilters" class="notify-dot filter-dot"></span>
      </button>

      <!-- Due-debt notifications are finance data: admins only -->
      <div v-if="isAdmin" class="dropdown">
        <button class="topbar-btn position-relative" type="button" data-bs-toggle="dropdown" data-bs-auto-close="true" aria-expanded="false" aria-label="Notifications">
          <i class="bi bi-bell"></i>
          <span v-if="dueDebts.length > 0" class="notify-dot"></span>
        </button>
        <div class="dropdown-menu dropdown-menu-end notify-menu">
          <p class="notify-head">Notifications</p>
          <router-link
            v-for="(item, i) in dueDebts"
            :key="i"
            class="dropdown-item notify-item"
            :to="{ name: 'debts' }"
          >
            <span class="notify-icon"><i class="bi bi-exclamation-circle"></i></span>
            <span>Unpaid debt to <strong>{{ item.creditor }}</strong> is due soon</span>
          </router-link>
          <p v-if="dueDebts.length === 0" class="notify-empty">
            <i class="bi bi-check2-circle"></i> You're all caught up
          </p>
        </div>
      </div>

      <div class="user-chip">
        <span class="avatar">{{ initials }}</span>
        <div class="user-meta">
          <span class="user-name">{{ user.username || '—' }}</span>
          <span class="user-role">Administrator</span>
        </div>
      </div>
    </div>
  </header>
</template>
<script>
import axios from 'axios';
import { authState } from '../utils/auth'

export default {
    emits: ['changestate', 'searchData'],
    props: {
        sidebarbool: Boolean,
        salespoint:Object,
        login:Boolean,
        activeRoute:String
    },
    data() {
      return {
        searchByDate:true,
        searchByText:true,
        searchByRange:true,
        switchVal: false,
        showFilters: false,
        isMobile: false,
        mobileQuery: null,
        dueDebts:[],
        searchVal:{
          date:null,
          searchValue: null,
          range :null,
        },
        user:[],
        searchRes:[],
        token:null
      }
    },
    created(){
      if(this.login){
          this.token = this.getCookie('token')
          this.getAuth()
          this.getDebtsNotify()
          this.searchMethod(this.activeRoute)
        }
    },
    mounted(){
      this.mobileQuery = window.matchMedia('(max-width: 767.98px)')
      this.isMobile = this.mobileQuery.matches
      this.mobileQuery.addEventListener('change', this.onMediaChange)
    },
    beforeUnmount(){
      if (this.mobileQuery) this.mobileQuery.removeEventListener('change', this.onMediaChange)
    },
    watch:{
      login(newValue){
        if(newValue){
          this.token = this.getCookie('token')
          this.getAuth()
          this.getDebtsNotify()
        }
      },
      activeRoute(newValue){
        if(newValue){
          this.searchMethod(newValue)
        }
        this.showFilters = false
      }
    },
    computed:{
      hasFilters(){
        return this.searchByDate || this.searchByText || this.searchByRange
      },
      // Shows a dot on the mobile search button when a filter is applied but hidden
      filtersActive(){
        const v = this.searchVal
        return !!(v.searchValue || v.date || (v.range && v.range.length))
      },
      isAdmin(){
        return !!authState.user && authState.user.role === 'admin'
      },
      pageTitle(){
        const titles = {
          dashboards: 'Finance Dashboard',
          overview: 'People Overview',
          members: 'Members',
          incomes: 'Income',
          tithes: 'Tithe',
          debts: 'Debts',
          expenses: 'Expenses',
          ledgers: 'Ledger',
          records: 'Service Records',
          events: 'Events',
          attendance: 'Attendance',
          membermap: 'Member Map',
          groups: 'Departments, Ministries & Cells',
          templates: 'Message Templates',
          schedules: 'Scheduled Messages',
          messages: 'Message Reports',
          settings: 'Settings'
        }
        return titles[this.activeRoute] || 'GGC'
      },
      todayLabel(){
        return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      },
      initials(){
        const name = (this.user && this.user.username) ? String(this.user.username) : ''
        return name ? name.slice(0, 2).toUpperCase() : 'U'
      }
    },
    methods:{
        onMediaChange(e){
          this.isMobile = e.matches
          if (!e.matches) this.showFilters = false
        },
        // Reset date filters when switching between single-date and range search
        clearData(){
          this.searchVal.date = null
          this.searchVal.range = null
        },
        getAuth(){
            axios.get('/api/users/auth',
             { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
              this.user = response.data
            })
            .catch(error =>{
                console.log(error)
            })
        },
        getDebtsNotify(){
          if (!this.isAdmin) return
          axios.get('/api/debts/notify',
            { headers:{'Authorization': `Bearer ${this.token}`}})
          .then(response => {
            this.dueDebts = response.data
          })
          .catch(error =>{
              console.log(error)
          })
        },
      search(){
        switch (this.$route.name) {
          case 'incomes':
            this.searchFx('incomes').then(response => {
              this.$emit('searchData', response.data)
            })
            .catch(error => {
              console.error('Error:', error);
            });
          break;
          case 'ledgers':
            this.searchFx('ledgers').then(response => {
                this.$emit('searchData', response.data)
              })
              .catch(error => {
                console.error('Error:', error);
              });
            break;
          case 'debts':
            this.searchFx('debts').then(response => {
              console.log(response.data)
              this.$emit('searchData', response.data)
            })
            .catch(error => {
              console.error('Error:', error);
            });
            break;
          case 'expenses':
              this.searchFx('expenses').then(response => {
                this.$emit('searchData', response.data)
              })
              .catch(error => {
                console.error(error);
              });
            break;
          case 'tithes':
            this.searchFx('tithes').then(response => {
              this.$emit('searchData', response.data)
            })
            .catch(error => {
              console.error('Error:', error);
            });
            break;
            case 'members':
            this.searchFx('members').then(response => {
              this.$emit('searchData', response.data)
            })
            .catch(error => {
              console.error('Error:', error);
            });
            break; 
            case 'dashboard':
            this.searchFx('dashboard').then(response => {
              this.$emit('searchData', response.data)
            })
            .catch(error => {
              console.error('Error:', error);
            });
            break;  
            case 'events':
            this.searchFx('events').then(response => {
              this.$emit('searchData', response.data)
            })
            .catch(error => {
              console.error('Error:', error);
            });
            break;                    
          default:
            console.log('Invalid option.');
        }
      },
      searchMethod(value){
        switch (value) {
          case 'members':
            this.searchByRange = false
            this.searchByDate = false
            this.searchByText = true
          break;
          case 'ledgers':
            this.searchByText = false
            this.searchByDate = false
            this.searchByRange = true
            break;
          case 'records':
            this.searchByDate = false
            this.searchByRange = true
            this.searchByText = false
            break;
          case 'schedules':
          case 'messages':
          case 'overview':
              this.searchByDate = false
              this.searchByText = false
              this.searchByRange = false
            break;
          case 'dashboards':
              this.searchByDate = false
              this.searchByText =false
              this.searchByRange = true
            break; 
          case 'events':
              this.searchByDate = false
              this.searchByText = true
              this.searchByRange = true
            break;              
          default:
            this.searchByDate = true
            this.searchByText = true
            this.searchByRange = true
        } 
      },
      async searchFx(routeName){
        let data
        if(this.switchVal){
          data = {
            searchValue: this.simplifyDate(this.searchVal.date),
            startDate:null,
            endDate:null
          }
        }else{
          data = {
            searchValue:this.searchVal.searchValue,
            startDate:this.searchVal.range ? this.simplifyDate(this.searchVal.range[0]) : null,
            endDate:this.searchVal.range ? this.simplifyDate(this.searchVal.range[1]) : null,
          }
        }
        return await axios.post(`/api/${routeName}/search`, data, 
        { headers:{'Authorization': `Bearer ${this.token}`}})
      },
      simplifyDate(originalDate) {
        const dateObject = new Date(originalDate);
        const year = dateObject.getFullYear();
        const month = (dateObject.getMonth() + 1).toString().padStart(2, '0');
        const day = dateObject.getDate().toString().padStart(2, '0');
        return `${year}-${month}-${day}`;
      },
      getCookie(cname) {
        let name = cname + "=";
        let ca = document.cookie.split(';');
        for(let i = 0; i < ca.length; i++) {
            let c = ca[i];
            while (c.charAt(0) == ' ') {
            c = c.substring(1);
            }
            if (c.indexOf(name) == 0) {
            return c.substring(name.length, c.length);
            }
        }
        return "";
      },
  }

};
</script>
<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 1020;
  display: flex;
  align-items: center;
  gap: 1rem;
  min-height: var(--ggc-topbar-h);
  padding: .6rem 1.75rem;
  background: rgba(255, 255, 255, .85);
  backdrop-filter: saturate(180%) blur(10px);
  border-bottom: 1px solid var(--ggc-border);
}

.topbar-btn {
  position: relative;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  border: 1px solid var(--ggc-border);
  background: var(--ggc-surface);
  color: var(--ggc-text-2);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.1rem;
  transition: background-color .15s ease, color .15s ease, border-color .15s ease;
}
.topbar-btn:hover { background: var(--ggc-surface-2); color: var(--ggc-text); border-color: var(--ggc-border-strong); }

.topbar-title { display: flex; flex-direction: column; line-height: 1.2; min-width: 0; }
.topbar-title h1 { font-size: 1.1rem; margin: 0; font-weight: 700; white-space: nowrap; }
.topbar-title span { font-size: .75rem; color: var(--ggc-text-3); white-space: nowrap; }

.topbar-search {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: .6rem;
  min-width: 0;
}

.date-switch { display: flex; align-items: center; gap: .4rem; padding-left: 2.5em; }
.date-switch .form-check-label { white-space: nowrap; font-size: .8rem; }

.search-input {
  position: relative;
  width: 280px;
  max-width: 100%;
}
.search-input .bi {
  position: absolute;
  left: .8rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--ggc-text-3);
  font-size: .85rem;
  pointer-events: none;
}
.search-input input {
  width: 100%;
  height: 38px;
  padding: 0 .9rem 0 2.2rem;
  border-radius: 10px;
  border: 1px solid var(--ggc-border);
  background: var(--ggc-surface-2);
  color: var(--ggc-text);
  font-size: .85rem;
  outline: none;
  transition: border-color .15s ease, box-shadow .15s ease, background-color .15s ease;
}
.search-input input:focus { background: var(--ggc-surface); border-color: var(--ggc-gold-500); box-shadow: var(--ggc-ring); }

.search-picker { width: 200px; }
.search-picker-range { width: 250px; }
.search-picker :deep(.dp__input) {
  height: 38px;
  border-radius: 10px;
  border-color: var(--ggc-border);
  background: var(--ggc-surface-2);
  font-size: .82rem;
}

.topbar-actions { display: flex; align-items: center; gap: .75rem; flex-shrink: 0; }

.notify-dot {
  position: absolute;
  top: 8px;
  right: 9px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ggc-danger);
  box-shadow: 0 0 0 2px #fff;
}
.notify-menu { width: 320px; max-height: 360px; overflow-y: auto; }
.notify-head { font-size: .72rem; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--ggc-text-3); margin: .25rem .6rem .4rem; }
.notify-item { display: flex; gap: .6rem; align-items: flex-start; white-space: normal; color: var(--ggc-text-2); font-size: .82rem; }
.notify-icon { color: var(--ggc-danger); background: var(--ggc-danger-soft); border-radius: 8px; width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.notify-empty { margin: .5rem .6rem; color: var(--ggc-text-3); font-size: .82rem; }
.notify-empty .bi { color: var(--ggc-success); }

.user-chip { display: flex; align-items: center; gap: .6rem; padding-left: .75rem; border-left: 1px solid var(--ggc-border); }
.avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--ggc-navy-700), var(--ggc-navy-600));
  color: #fff;
  font-weight: 700;
  font-size: .8rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  letter-spacing: .02em;
}
.user-meta { display: flex; flex-direction: column; line-height: 1.2; }
.user-name { font-weight: 600; font-size: .85rem; color: var(--ggc-text); text-transform: capitalize; }
.user-role { font-size: .72rem; color: var(--ggc-text-3); }

@media (max-width: 1199.98px) {
  .topbar { flex-wrap: wrap; }
  .topbar-search { order: 3; flex-basis: 100%; justify-content: flex-start; }
  .topbar-actions { margin-left: auto; }
}
.filter-toggle { display: none; }
.filter-toggle.active { background: var(--ggc-navy-700); border-color: var(--ggc-navy-700); color: #fff; }
.filter-dot { top: 6px; right: 6px; background: var(--ggc-gold-500); }

@media (max-width: 767.98px) {
  .topbar { padding: .5rem .75rem; gap: .5rem; flex-wrap: wrap; }
  .topbar-btn { width: 40px; height: 40px; }
  /* Title takes the leftover width and truncates instead of pushing the actions to a new row */
  .topbar-title { flex: 1 1 0; overflow: hidden; }
  .topbar-title h1 { font-size: 1rem; overflow: hidden; text-overflow: ellipsis; }
  .topbar-title span { display: none; }
  .topbar-actions { gap: .4rem; margin-left: 0; }
  .user-meta { display: none; }
  .user-chip { padding-left: .4rem; }
  .avatar { width: 36px; height: 36px; }
  .filter-toggle { display: inline-flex; }

  /* Filters collapse into a panel under the bar */
  .topbar-search { display: none; }
  .topbar-search.open {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem;
    padding: .25rem 0 .35rem;
  }
  .topbar-search.open .search-input { flex: 1 1 100%; order: -1; }
  .topbar-search.open .date-switch { flex: 0 0 auto; }
  .topbar-search.open .search-picker { flex: 1 1 160px; min-width: 0; width: auto; }
  .search-input input { height: 42px; font-size: 16px; }
  .search-picker :deep(.dp__input) { height: 42px; font-size: 16px; }
  .notify-menu { width: min(320px, calc(100vw - 1.5rem)); }
}
</style>

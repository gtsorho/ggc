<template>
  <div class="app-shell" :class="{ 'is-collapsed': !sidebarbool, 'is-mobile': isMobile }">
    <Sidebar
      :sidebarVal="sidebarbool"
      @humburgerClick="sidebarbool = true"
      @collapse="sidebarbool = false"
      @navigate="onNavigate"
      @currentTab="(data) => currentTab = data"
    />
    <transition name="fade">
      <div v-if="isMobile && sidebarbool" class="sidebar-backdrop" @click="sidebarbool = false"></div>
    </transition>

    <div id="main">
      <Navbar
        :sidebarbool="sidebarbool"
        :activeRoute="currentRoute"
        :login="login"
        @changestate="sidebarbool = !sidebarbool"
        @searchData="passData"
      />
      <main class="app-content">
        <router-view :navData="navData"></router-view>
      </main>
    </div>
  </div>
</template>
<script>

import Sidebar from '@/components/sidebar.vue'
import Navbar from '@/components/navbar.vue'

const MOBILE_BREAKPOINT = 768

export default {
    components:{
        Sidebar,
        Navbar,
    },
    props:[
        'user'
    ],
    data() {
        return {
            login:false,
            navData:null,
            sidebarbool:true,
            isMobile:false,
            currentTab:null,
            salespoint:null
        }
    },
    created(){
        if(this.getCookie('token') == null || this.getCookie('token') == '' || !this.getCookie('token')){
            this.$router.push({name: 'login'})
        }else{
            this.login = true
        }
    },
    mounted(){
        this.isMobile = window.innerWidth < MOBILE_BREAKPOINT
        this.sidebarbool = !this.isMobile
        window.addEventListener('resize', this.onResize)
    },
    beforeUnmount(){
        window.removeEventListener('resize', this.onResize)
    },
    methods:{
        onResize(){
            const mobile = window.innerWidth < MOBILE_BREAKPOINT
            if (mobile !== this.isMobile) {
                this.isMobile = mobile
                this.sidebarbool = !mobile
            }
        },
        onNavigate(){
            if (this.isMobile) this.sidebarbool = false
        },
        passData(data){
            this.navData = data
        },
        getCookie(cname){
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
        }
    },
    computed: {
        currentRoute() {
            return this.$route.name;
        },
    },
}
</script>
<style>
.app-shell { min-height: 100vh; background: var(--ggc-bg); }

#main {
    margin-left: var(--ggc-sidebar-w);
    min-height: 100vh;
    transition: margin-left .25s ease;
}
.app-shell.is-collapsed #main,
.app-shell.is-mobile #main {
    margin-left: var(--ggc-sidebar-rail);
}

.app-content {
    padding: 1.5rem 1.75rem 2.5rem;
    max-width: 1600px;
}
@media (max-width: 767.98px) {
    .app-content { padding: 1rem .9rem 2rem; }
}

.sidebar-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(5, 11, 46, .45);
    backdrop-filter: blur(2px);
    z-index: 1035;
}
.fade-enter-active, .fade-leave-active { transition: opacity .2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>

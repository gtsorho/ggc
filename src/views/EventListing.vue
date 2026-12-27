<template >
    <div class="public-page">
        <header class="public-header">
            <div class="inner">
                <img src="../assets/logo.png" alt="GGC logo">
                <div>
                    <h5>Greater Grace Chapel</h5>
                    <small>Assemblies of God</small>
                </div>
            </div>
        </header>
        <div class="public-body">
            <div class="mb-4 text-center">
                <h1 class="h3 mb-1">Church events</h1>
                <p class="text-secondary mb-0">See what's coming up and our regular gatherings.</p>
            </div>          
            <div class="">
                <div class="row g-3 pb-2 align-items-center justify-content-center">
                    <div class="col-auto">
                        <label for="inputPassword6" class="col-form-label">Now to</label>
                    </div>
                    <div class="col-3">
                        <input type="number" id="inputPassword6" @change="getUpcoming()" class="form-control form-control-sm" v-model="noDays" aria-describedby="passwordHelpInline">
                    </div>
                    <div class="col-auto ">
                        <span id="passwordHelpInline" class="form-text">
                        days from today
                        </span>
                    </div>
                </div> 
                <div class=" container  d-flex px-3 justify-content-center my-1 ">     
                    <div class="seg-tabs" role="tablist">
                        <button type="button" role="tab" class="seg-tab" :class="{ active: tab === true }" @click="tab = true"><i class="bi bi-calendar-event"></i> Upcoming</button>
                        <button type="button" role="tab" class="seg-tab" :class="{ active: tab === false }" @click="tab = false"><i class="bi bi-arrow-repeat"></i> Recurring</button>
                    </div> 

                </div> 
                <div class=" container overflow-y-auto mt-2" style=" max-height:70vh" v-if="tab">
                    <div v-for="(event , i) in upcoming" :key="i" class="alert alert-danger shadow py-2" role="alert">
                        <p class="mb-0 text-capitalize fw-bold">{{event.subject}}</p>
                        <small class="">{{new Date(event.start_date).toDateString()}} - {{new Date(event.end_date).toDateString()}}</small>
                    </div>
                    <p class="" :class="upcoming.length == 0 ? 'text-center': 'text-end'" style="font-size:13px;"> You have ({{ upcoming.length }}) upcoming events </p>
                </div>
                <div class=" container overflow-y-auto mt-2" style=" max-height:70vh" v-else>
                    <div v-for="(event , i) in recurring" :key="i" class="alert alert-warning shadow py-2" role="alert">
                        <p class="mb-0 text-capitalize fw-bold">{{event.subject}}</p>
                        <small class="">{{event.description}}</small>
                    </div>
                    <p class="text-end" style="font-size:13px;"> You have ({{ recurring.length }}) recurring events </p>
                </div> 
            </div>
        </div>
    </div>

        <!-- Button trigger modal -->
        <button type="button" ref="errModal" hidden  class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#error">
        Launch demo modal
        </button>

        <!-- Modal -->
        <div class="modal fade" id="error" tabindex="-1" aria-labelledby="errorLabel" aria-hidden="true">
            <div class="modal-dialog">
                <div class="modal-content d-flex">
                    <div class="modal-body d-flex justify-content-between" style="font-size:13px">
                        <p class="text-danger p-0 px-1 m-0 border-2 border-start border-danger border-end">error : {{err}}</p>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                </div>
            </div>
        </div>
</template>
<script>
import axios from 'axios'
import LeftPane from '../components/leftPane.vue'

export default {
    components: {
        LeftPane
    },
    props: {
        navData:Object
    },
    data() {
        return {
            tab:true,
            total:0,
            noDays:30,
            err:'',
            update:false,
            selectedItems: [],
            selectAll: false,
            msgColor:null,
            msg:'',
            event:{
                subject:null,
                completed:false,
                recurring:false,
                description:null,
                range :[],   
            },
            events:[],
            upcoming:[],
            recurring:[],
            token:null
        }
    },
     mounted(){
        this.token = this.getCookie('token')
        if(this.token) this.getEvents()
    },
    methods:{
        getUpcoming(){
            axios.get('/api/events/upcoming/'+ this.noDays,
             { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.upcoming = response.data[0]
                this.recurring = response.data[1]
            })
            .catch(error =>{
                this.err = error.response.data
                this.$refs.errModal.click()
            })
        },
        getEvents(){
            this.getUpcoming()
            axios.get('/api/events/',
             { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.events = response.data.map(event => {
                    return {
                        ...event,
                        range: [event.start_date, event.end_date]
                    };
                });
            })
            .catch(error =>{
                console.log(error)
            })
        },
        selectAllItems() {
            if (this.selectAll) {
                this.selectedItems = this.events.map(event => event.id);
            } else {
                this.selectedItems = [];
            }
        },
        assignEvent(data){
            this.event = data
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
    },
    watch:{
        navData(newData, oldData){
            if(newData || newData != null){
                this.events = newData
            }else{
                this.getEvents()
            }
        }
    },
}
</script>

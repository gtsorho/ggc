<template >
    <div class="container-fluid px-0">
        <div class="row g-3">
            <div class="col-12 col-lg-4">
                <h2 class="section-title"><i class="bi bi-person-gear"></i> Users</h2>
                <div>
                    <form class="row cardBg needs-validation mx-0 p-3" @submit.prevent>
                        <div class="col-md-12">
                            <label for="inputName4" class="form-label">Username</label>
                            <input type="text" required v-model="user.username"  class="form-control form-control-sm" id="inputName4" placeholder="johndoe">
                        </div>
                        <div class="col-md-12">
                            <label for="userRole" class="form-label">Role</label>
                            <select id="userRole" v-model="user.role" class="form-select form-select-sm">
                                <option value="officer">Officer — members, map, attendance, events</option>
                                <option value="admin">Admin — full access incl. finance</option>
                            </select>
                        </div>
                        <div class="col-md-12">
                            <label for="userPassword" class="form-label">Password <span v-if="update" class="text-secondary fw-normal">(leave blank to keep)</span></label>
                            <input type="password" :required="!update" v-model="user.password" class="form-control form-control-sm" id="userPassword" autocomplete="new-password" placeholder="*********">
                        </div>
                        <div class="col-md-12">
                            <label for="userPassword2" class="form-label">Confirm Password</label>
                            <input type="password" :required="!update" v-model="user.repeat_password" class="form-control form-control-sm" id="userPassword2" autocomplete="new-password" placeholder="**********">
                        </div>
                         <div class="col-12 d-flex gap-2 align-items-end">
                            <button class="btn btn-sm btn-outline-warning" v-if="!update" id="inputName4" type="submit" :disabled="saving" @click="createUser()" placeholder="john doe">Save</button>
                            <button class="btn btn-sm btn-outline-info mx-1" @click="updateUser" v-else id="inputName4"  placeholder="john doe">update</button>
                            <button class="btn btn-sm btn-success" v-if="update" @click="update = false, user = emptyUser()" id="inputName4" placeholder="john doe">+</button>
                        </div>
                    </form>
                </div>
                <div>
                    <div class="table-responsive my-3 cardBg">
                        <table class="w-100 table-hover " style="font-size:14px">
                        <thead>
                            <tr>
                                <th scope="col" style="width: 20px;"> 
                                    <input class="form-check-input"  type="checkbox" v-model="selectAll" @change="selectAllItems" id="flexCheckDefault">
                                </th>
                                <th scope="col">#</th>
                                <th scope="col">Username</th>
                                <th scope="col">Role</th>
                                <th scope="col" class="d-flex justify-content-center ">
                                    <button class="btn btn-outline-danger btn-sm" v-if="selectAll || selectedItems.length > 0" @click="deleteSelectedItems" ><i class="bi bi-trash3"></i></button>
                                    <i class="bi bi-three-dots" v-else></i>                                 
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(user, i) in users" :key="i">
                                <td>
                                    <div class="form-check">
                                    <input class="form-check-input" type="checkbox" v-model="selectedItems" :value="user"  id="flexCheckDefault">
                                </div>
                                </td>
                                <td>{{i +1}}</td>
                                <td>{{user.username}}</td>
                                <td>
                                    <span class="chip" :class="user.role === 'admin' ? 'chip-warning' : 'chip-info'">{{ user.role }}</span>
                                </td>
                                <td class="d-flex justify-content-center ">
                                    <button class="btn-outline-warning btn btn-sm m-1" @click="assignUser(user)"><i class="bi bi-pencil-square"></i></button>
                                    <button class="btn btn-outline-danger btn-sm m-1" @click="deleteUser(user.id)" ><i class="bi bi-trash3"></i></button>
                                </td>
                            </tr>
                        </tbody>
                        </table>
                    </div>        
                </div>
            </div>
            
            <div class="col-12 col-lg-8">
                <h2 class="section-title"><i class="bi bi-sliders"></i> Configuration</h2>
                <div class="accordion" id="accordionExample">
                    <div class="accordion-item">
                        <h2 class="accordion-header">
                        <button class="accordion-button" type="button" data-bs-toggle="collapse" data-bs-target="#collapseOne" aria-expanded="true" aria-controls="collapseOne">
                            Ledger Heads
                        </button>
                        </h2>
                        <div id="collapseOne" class="accordion-collapse collapse show" data-bs-parent="#accordionExample">
                        <div class="accordion-body">
                            <div class="row cardBg needs-validation py-2"  >
                                <div class="col-md-12">
                                    <label for="inputName4" class="form-label">Ledger Title</label>
                                    <input type="text" required v-model="ledgerhead.title" class="form-control form-control-sm" id="inputName4" placeholder="GGC_Ledger_2024">
                                </div>
                                <div class="col-md-6">
                                    <label for="inputName4" class="form-label">Account Name</label>
                                    <input type="text" required v-model="ledgerhead.account_name"  class="form-control form-control-sm" id="inputName4" placeholder="GGC A/G">
                                </div>
                                <div class="col-md-6">
                                    <label for="inputName4" class="form-label">Account Number</label>
                                    <input type="text" required v-model="ledgerhead.account_no" class="form-control form-control-sm" id="inputName4" placeholder="12200114588996">
                                </div>
                                <div class="col-md-6">
                                    <label for="inputName4" class="form-label">Starting Balance</label>
                                    <input type="text" required v-model="ledgerhead.start_bal" class="form-control form-control-sm" id="inputName5" placeholder="2300">
                                </div>
                                <div class="col-md-6 d-flex py-4 justify-content-center">
                                    <div class="form-check form-switch mx-auto"  style="font-size: 0.8rem !important;" >
                                        <div class="my-auto">
                                            <input class="form-check-input" :disabled="ledgerhead.active" v-model="ledgerhead.active" @change="alert(ledgerhead)" type="checkbox" role="switch" id="flexSwitchCheckDefault">
                                            <label class="form-check-label" style="width: max-content;" for="flexSwitchCheckDefault">Set as active</label>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-md-12 p-2 d-flex justify-content-between align-items-end ">
                                    <div>
                                        <button style="width:1in" class="btn btn-sm btn-outline-warning" v-if="!updateHead" id="inputName4" :disabled="savingHead" @click="createLedger()"  placeholder="john doe">Save</button>
                                        <button style="width:1in" class="btn btn-sm btn-outline-info mx-1" :disabled="savingHead" @click="updateLedgerHead" v-else id="inputName4"  placeholder="john doe">update</button>
                                        <button style="width:1in" class="btn btn-sm btn-success" v-if="updateHead" @click="updateHead = false, ledgerhead = emptyLedgerHead()" id="inputName4" placeholder="john doe">+</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                            <div class="container-fluid p-3">
                                <span class="badge rounded-pill text-bg-secondary m-1" v-for="(ledgerhead, i) in ledgerheads" :key="i" > <span style="cursor: pointer"  class="badge text-bg-warning" @click="assignLedgerHead(ledgerhead)">{{ledgerhead.title}}</span> <span style="cursor: pointer"  class="badge text-bg-danger" @click="deleteLedgerHead(ledgerhead.id)">Del</span></span>
                            </div>
                        </div>
                    </div>
                    <div class="accordion-item">
                        <h2 class="accordion-header">
                        <button class="accordion-button collapsed "  type="button" data-bs-toggle="collapse" data-bs-target="#collapseTwo" aria-expanded="false" aria-controls="collapseTwo">
                            Default Settings
                        </button>
                        </h2>
                        <div id="collapseTwo" class="accordion-collapse collapse" data-bs-parent="#accordionExample">
                            <div class="accordion-body">
                                <div class="d-flex justify-content-end mb-3"><button class="btn btn-sm btn-primary px-4" :disabled="savingSettings" @click="updateSettings"><i class="bi bi-check2 me-1"></i>Save settings</button></div>
                                <div v-for="(setting, i) in settings" :key="i">
                                    <div class="row mb-3" v-if="setting.datatype == 'string' || setting.datatype == 'number'">
                                        <label for="inputName4" class="col-sm-2 col-form-label">{{setting.tag}}</label>
                                        <div class="col-sm-10">
                                            <input type="text" v-model="settings[i].value" class="form-control form-control-sm" id="inputName5" placeholder="value">
                                        </div>
                                    </div>
                                    <fieldset  class="row mb-3 " v-else>
                                        <legend class="col-form-label text-capitalize col-sm-4 pt-0">{{setting.tag}}</legend>
                                        <div class="col-sm-8">
                                            <div class="form-check form-switch">
                                                <input class="form-check-input" v-model="settings[i].value" type="checkbox" role="switch" id="flexSwitchCheckDefault">
                                            </div>
                                        </div>
                                    </fieldset >
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="accordion-item">
                        <h2 class="accordion-header">
                        <button class="accordion-button collapsed" disabled type="button" data-bs-toggle="collapse" data-bs-target="#collapseThree" aria-expanded="false" aria-controls="collapseThree">
                            Expense
                        </button>
                        </h2>
                        <div id="collapseThree" class="accordion-collapse collapse" data-bs-parent="#accordionExample">
                        <div class="accordion-body">
                            <strong>This is the third item's accordion body.</strong> It is hidden by default, until the collapse plugin adds the appropriate classes that we use to style each element. These classes control the overall appearance, as well as the showing and hiding via CSS transitions. You can modify any of this with custom CSS or overriding our default variables. It's also worth noting that just about any HTML can go within the <code>.accordion-body</code>, though the transition does limit overflow.
                        </div>
                        </div>
                    </div>
                    </div>
            </div>
        </div>
    </div>
</template>
<script>
import axios from 'axios'
import Messaging from '../components/messaging.vue'

export default {
    components: {
        Messaging
    },
      props: {
    navData:Object
  },
    data() {
        return {
            update:false,
            updateHead:false,
            users:[],
            selectedItems: [],
            settings: [],
            saving:false,
            savingHead:false,
            savingSettings:false,
            selectAll: false,
            user: this.emptyUser(),
            ledgerhead: this.emptyLedgerHead(),
            ledgerheads: [],
            token:null
        }
    },
    created(){
        this.token = this.getCookie('token')
        if(this.token){
            this.getLedgerHeads()
            this.getUsers()
            this.getSettings()
        }
    },
    methods:{
        selectAllItems() {
            if (this.selectAll) {
                this.selectedItems = this.users.map(user => user);
            } else {
                this.selectedItems = [];
            }
        },
        assignUser(data){
            // Copy so editing the form doesn't change the table row before saving
            this.user = { id: data.id, username: data.username, role: data.role || 'officer', password: '', repeat_password: '' }
            this.update = true
        },
        assignLedgerHead(data){
            this.ledgerhead = data
            this.updateHead = true
        },
        getType(index){
            return this.typeofDept[index]
        },
        emptyUser(){
            return {
                username:null,
                role:'officer',
                password:null,
                repeat_password:null,
            }
        },
        emptyLedgerHead(){
            return {
                account_name:null,
                account_no:null,
                title:null,
                start_bal:null,
                active:false,
            }
        },
        createUser(){
            // the form uses @submit.prevent, so no event handling needed here
            if(this.saving) return
            this.saving = true
            axios.post('/api/users/', this.user,
                { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('User created')
                this.user = this.emptyUser()
                this.getUsers()
                })
            .catch(error =>{
                this.$toast.error(error)
            })
            .finally(() => {
                this.saving = false
            })
        },
        createLedger(){
            if(this.savingHead) return
            this.savingHead = true
            delete this.ledgerhead.active
            axios.post('/api/ledgers/ledgerhead', this.ledgerhead,
                { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('Ledger head created')
                this.ledgerhead = this.emptyLedgerHead()
                this.getLedgerHeads()
                })
            .catch(error =>{
                this.ledgerhead.active = false
                this.$toast.error(error)
            })
            .finally(() => {
                this.savingHead = false
            })
        },
        updateUser(){
            // NOTE: the backend user update handler currently never sends a
            // response, so this promise may not settle until a timeout.
            axios.post('/api/users/update/'+ this.user.id, this.user,
                      { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('User updated')
                this.user = this.emptyUser()
                this.update = false
                this.getUsers()
                })
            .catch(error =>{
                this.$toast.error(error)
            })
        },
        deleteUser(id){
            axios.get('/api/users/delete/'+ id,
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('User deleted')
                this.getUsers()
            })
            .catch(error =>{
                this.$toast.error(error)
            })
        },
        updateLedgerHead(){
            if(this.savingHead) return
            this.savingHead = true
            axios.post('/api/ledgers/ledgerhead/update/'+ this.ledgerhead.id, this.ledgerhead,
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('Ledger head updated')
                this.ledgerhead = this.emptyLedgerHead()
                this.updateHead = false
                this.getLedgerHeads()
                })
            .catch(error =>{
                this.$toast.error(error)
            })
            .finally(() => {
                this.savingHead = false
            })
        },
        deleteLedgerHead(id){
            var result = confirm("Do you want to perform this action?");
            if(result){
                axios.get('/api/ledgers/ledgerhead/delete/'+ id,
                { headers:{'Authorization': `Bearer ${this.token}`}})
                .then(response => {
                    this.$toast.success('Ledger head deleted')
                    if(this.ledgerhead.id === id){
                        this.ledgerhead = this.emptyLedgerHead()
                        this.updateHead = false
                    }
                    this.getLedgerHeads()
                })
                .catch(error =>{
                    this.$toast.error(error)
                })
            }
        },

        deleteSelectedItems() {
            const deletePromises = this.selectedItems.map(user =>
                axios.delete(`/api/users/delete/${user.id}`,
                { headers:{'Authorization': `Bearer ${this.token}`}}));
            Promise.all(deletePromises)
            .then(responses => {
                this.$toast.success(`${responses.length} user(s) deleted`)
                this.selectedItems = []
                this.selectAll = false
            })
            .catch(error => {
                this.$toast.error(error)
            })
            .finally(() => {
                this.getUsers()
            });
        },
        getUsers(){
            axios.get('/api/users/',
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.users =  response.data
            })
            .catch(error =>{
                this.$toast.error(error)
            })
        },
        getSettings(){
            axios.get('/api/settings/',
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.settings =  response.data
            })
            .catch(error =>{
                this.$toast.error(error)
            })
        },
        updateSettings(){
            if(this.savingSettings) return
            this.savingSettings = true
            const updatePromises = this.settings.map(setting =>
                axios.post(`/api/settings/update/${setting.id}`, setting,
                { headers:{'Authorization': `Bearer ${this.token}`}})
            );
            Promise.all(updatePromises)
            .then(responses => {
                this.$toast.success('Settings saved')
            })
            .catch(error => {
                this.$toast.error(error)
            })
            .finally(() => {
                this.savingSettings = false
            });
        },
        getLedgerHeads(){
            axios.get('/api/ledgers/ledgerheads',
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.ledgerheads =  response.data
            })
            .catch(error =>{
                this.$toast.error(error)
            })
        },
        alert(data){
            var result = confirm("Do you want to perform this change?\nNo need to save after!");
            if (result) {
                axios.get('/api/ledgers/setactive/'+ data.id,
                { headers:{'Authorization': `Bearer ${this.token}`}})
                .then(response => {
                    this.$toast.success(`'${data.title}' is now the active ledger`)
                    this.getLedgerHeads()
                })
                .catch(error =>{
                    data.active = false
                    this.$toast.error(error)
                    this.getLedgerHeads()
                })
            } else {
                this.getLedgerHeads()
            }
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
                this.users = newData
            }else{
                this.getUsers()
            }
        },
    },
}
</script>
<style scoped>
.section-title {
    font-size: .8rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: .06em;
    color: var(--ggc-text-3);
    margin: 0 0 .75rem;
    display: flex;
    align-items: center;
    gap: .4rem;
}
</style>

<template >
    <div class="container-fluid px-0">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
            <div class="seg-tabs" role="tablist">
                <button v-for="(item, index) in menuItems" :key="index" type="button" role="tab" class="seg-tab" :class="{ active: activeIndex === index }" :aria-selected="activeIndex === index" @click="setActive(index)">
                    <i class="bi" :class="['bi-person-plus', 'bi-people', 'bi-chat-dots'][index]"></i> {{ item }}
                </button>
            </div>
            <span class="chip chip-info" v-if="activeIndex !== 0"><i class="bi bi-check2-square"></i> {{selectedItems.length}} selected · {{members.length}} members</span>
        </div>
        <div class="row">
            <div class="col">
                <div v-if="activeIndex == 0">
                    <div class="row needs-validation cardBg mx-0 p-3 p-md-4" >
                        <div class="col-md-6">
                            <label for="inputName4" class="form-label">Name</label>
                            <input type="text" required v-model="member.name"  class="form-control form-control-sm" id="inputName4" placeholder="john doe">
                        </div>
                        <div class="col-md-6">
                            <label for="inputName4" class="form-label">Location</label>
                            <input type="text" required v-model="member.location" class="form-control form-control-sm" id="inputName4" placeholder="Klagon Near ....">
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="inputName4" class="form-label">Marital Status</label>
                            <select v-model="member.status" class="form-select form-select-sm " aria-label="Default select example">
                                <option selected>Open this select menu</option>
                                <option v-for="(value, i) in statuses" :key="i"  :value="value">{{value}}</option>
                            </select>                        
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="inputName4" class="form-label">Department</label>
                            <select v-model="member.department" class="form-select form-select-sm " aria-label="Default select example">
                                <option selected>Open this select menu</option>
                                <option v-for="(value, i) in departments" :key="i"  :value="value">{{value}}</option>
                            </select>                        
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="inputName4" class="form-label">Ministry</label>
                            <select v-model="member.ministry" class="form-select form-select-sm " aria-label="Default select example">
                                <option selected>Open this select menu</option>
                                <option v-for="(value, i) in ministries" :key="i"  :value="value">{{value}}</option>
                            </select>                        
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="inputName4" class="form-label">Cell</label>
                            <select v-model="member.cell" class="form-select form-select-sm " aria-label="Default select example">
                                <option selected>Open this select menu</option>
                                <option v-for="(value, i) in cells" :key="i"  :value="value">{{value}}</option>
                            </select>                        
                        </div>
                            <div class="col-md-4 my-2">
                            <label for="inputName4" class="form-label">Date of Birth</label>
                            <input type="date" v-model="member.dob" required  class="form-control   px-3 form-control-sm" id="inputName4" >
                        </div>
                         <div class="col-md-6 my-2">
                            <label for="inputName4" class="form-label">Phone 01</label>
                            <input type="tel" inputmode="tel" required v-model="member.phone" class="form-control form-control-sm" :class="{ 'is-invalid': phoneErrors.phone }" placeholder="024 xxx xxxx">
                            <div class="invalid-feedback">{{ phoneErrors.phone }}</div>
                        </div>
                         <div class="col-md-6">
                            <label for="inputName4" class="form-label">Phone 02</label>
                            <input type="tel" inputmode="tel" v-model="member.phone_two"  class="form-control form-control-sm" :class="{ 'is-invalid': phoneErrors.phone_two }" placeholder="023 xxx xxxx">
                            <div class="invalid-feedback">{{ phoneErrors.phone_two }}</div>
                        </div>
                        <div class="col-md-6">
                            <label for="inputName4" class="form-label">Profession</label>
                            <input type="text" v-model="member.profession"  class="form-control form-control-sm" id="inputName4" placeholder="Tailor">
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="mPortfolio" class="form-label">Portfolio <span class="text-secondary small">(optional)</span></label>
                            <input type="text" v-model="member.portfolio" maxlength="100" list="portfolioList" class="form-control form-control-sm" id="mPortfolio" placeholder="e.g. Elder, Deacon, Usher">
                            <datalist id="portfolioList">
                                <option v-for="p in portfolios" :key="p" :value="p"></option>
                            </datalist>
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="mJoined" class="form-label">Date of joining <span class="text-secondary small">(optional)</span></label>
                            <input type="date" v-model="member.date_joined" :max="todayStr()" class="form-control form-control-sm" id="mJoined">
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="mEmName" class="form-label">Emergency contact name <span class="text-secondary small">(optional)</span></label>
                            <input type="text" v-model="member.emergency_contact_name" maxlength="100" class="form-control form-control-sm" id="mEmName" placeholder="e.g. Ama Mensah (sister)">
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="mEmPhone" class="form-label">Emergency contact phone <span class="text-secondary small">(optional)</span></label>
                            <input type="tel" inputmode="tel" v-model="member.emergency_contact_phone" class="form-control form-control-sm" :class="{ 'is-invalid': phoneErrors.emergency_contact_phone }" id="mEmPhone" placeholder="020 xxx xxxx">
                            <div class="invalid-feedback">{{ phoneErrors.emergency_contact_phone }}</div>
                        </div>
                         <div class="col-md-12 d-flex align-items-end justify-content-between my-2 ">
                            <div>
                                <button style="width:1in" class="btn btn-sm btn-outline-warning" v-if="!update" id="inputName4" type="submit" :disabled="saving" @click="createMember()" placeholder="john doe">Save</button>
                                <button style="width:1in" class="btn btn-sm btn-outline-info mx-1" :disabled="saving" @click="updateMember" v-else id="inputName4"  placeholder="john doe">update</button>
                                <button style="width:1in" class="btn btn-sm btn-success" v-if="update" @click="update = false, member = emptyMember()" id="inputName4" placeholder="john doe">+</button>
                            </div>
                        </div>
                    </div>
                </div>
                <div  v-if="activeIndex == 1">
                    <div class="table-responsive cardBg"  style="max-height:70vh">
                                                    <table class="w-100">
                            <thead class="sticky-top top-0">
                                <tr class="">
                                    <th scope="col" style="width: 20px;"> 
                                        <input class="form-check-input"  type="checkbox" v-model="selectAll" @change="selectAllItems" id="flexCheckDefault">
                                    </th>
                                    <th scope="col">#</th>
                                    <th scope="col">Name</th>
                                    <th scope="col">DOB</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Phone 01</th>
                                    <th scope="col">Phone 02</th>
                                    <th scope="col">Profession</th>
                                    <th scope="col">Portfolio</th>
                                    <th scope="col">Joined</th>
                                    <th scope="col">Emergency contact</th>
                                    <th scope="col">Location</th>
                                    <th scope="col">Ministry</th>
                                    <th scope="col">Dept</th>
                                    <!-- <th scope="col">Cell</th> -->
                                <th scope="col" class="d-flex justify-content-center ">   
                                    <button class="btn btn-outline-danger btn-sm" v-if="selectAll || selectedItems.length > 0" @click="deleteSelectedItems" ><i class="bi bi-trash3"></i></button>
                                    <i class="bi bi-three-dots" v-else></i>                                 
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(member, i) in members" :key="i">
                                <td>
                                    <div class="form-check">
                                        <input class="form-check-input" type="checkbox" v-model="selectedItems" :value="member"  id="flexCheckDefault">
                                </div>
                                </td>
                                <td>{{i +1}}</td>
                                <td>{{member.name}}</td>
                                <td>{{toDateString(member.dob)}}</td>
                                <td>{{member.status}}</td>
                                <td>{{member.phone}}</td>
                                <td>{{member.phone_two}}</td>
                                <td>{{member.profession}}</td>  
                                <td>{{member.portfolio}}</td>
                                <td>{{member.date_joined ? toDateString(member.date_joined) : ''}}</td>
                                <td>{{[member.emergency_contact_name, member.emergency_contact_phone].filter(Boolean).join(' · ')}}</td>
                                <td>{{member.location}}</td>  
                                <td>{{member.ministry}}</td>  
                                <td>{{member.department}}</td>  
                                <!-- <td>{{member.cell}}</td>   -->

                                <td class="d-flex justify-content-center ">
                                    <button class="btn-outline-warning btn btn-sm m-1" @click="assignMember(member)"><i class="bi bi-pencil-square"></i></button>
                                    <button class="btn btn-outline-danger btn-sm m-1" @click="deleteMember(member.id)" ><i class="bi bi-trash3"></i></button>
                                </td>
                            </tr>
                        </tbody>
                        </table>
                    </div>        
                </div>
                <div class="cardBg p-3 p-md-4"  v-if="activeIndex == 2">
                <Messaging :selectedMembers="selectedItems"/>
                </div>
            </div>
            
        </div>
    </div>
</template>
<script>
import axios from 'axios'
import Messaging from '../components/messaging.vue'
import { phoneError } from '../utils/phone'
import { loadGroups, groupOptions } from '../utils/groups'

export default {
    components: {
        Messaging
    },
      props: {
    navData:Object
  },
    data() {
        return {
            activeIndex: 1,
            menuItems: ['Add Member', 'Membership', 'Send Message'],
            statuses:['single','married','child'],
            groups:{ department:[], ministry:[], cell:[] },
            update:false,
            members:[],
            selectedItems: [],
            selectAll: false,
            saving:false,
            phoneChecked:false,
            member:this.emptyMember(),
            token:null
        }
    },
    computed: {
        // Group lists come from /api/groups; a member's legacy value is kept as an option
        departments() { return groupOptions(this.groups.department, this.member.department, true) },
        ministries() { return groupOptions(this.groups.ministry, this.member.ministry) },
        cells() { return groupOptions(this.groups.cell, this.member.cell, true) },
        // Errors show once a number is typed, or after a save attempt
        phoneErrors() {
            const show = v => this.phoneChecked || (v != null && String(v).trim() !== '')
            return {
                phone: show(this.member.phone) ? phoneError(this.member.phone, true) : '',
                phone_two: show(this.member.phone_two) ? phoneError(this.member.phone_two, false) : '',
                emergency_contact_phone: show(this.member.emergency_contact_phone) ? phoneError(this.member.emergency_contact_phone, false) : ''
            }
        },
        // Portfolios already in use, offered as suggestions
        portfolios() {
            return [...new Set(this.members.map(m => m.portfolio).filter(Boolean))].sort()
        }
    },
    created(){
        this.token = this.getCookie('token')
        if(this.token) this.getMembers()
        this.loadGroupLists()
    },
    methods:{
        setActive(index) {
        this.activeIndex = index; // Set the clicked item as active
        },
        selectAllItems() {
            if (this.selectAll) {
                this.selectedItems = this.members.map(member => member);
            } else {
                this.selectedItems = [];
            }
        },
        assignMember(data){
            // copy so the table row doesn't change before saving; date inputs need YYYY-MM-DD
            const day = v => v ? String(v).slice(0, 10) : null
            this.member = { ...data, dob: day(data.dob), date_joined: day(data.date_joined) }
            this.update = true
        },
        getType(index){
            return this.typeofDept[index]
        },
        loadGroupLists(){
            loadGroups().then(groups => {
                this.groups = groups
                // Default ministry 'youth' may not exist; fall back to the first one
                if (!this.update && this.member.ministry === 'youth' && !groups.ministry.includes('youth')) {
                    this.member.ministry = this.defaultMinistry()
                }
            }).catch(error => this.$toast.error(error))
        },
        defaultMinistry(){
            const list = (this.groups && this.groups.ministry) || []
            return !list.length || list.includes('youth') ? 'youth' : list[0]
        },
        emptyMember(){
            return {
                name:null,
                location:null,
                phone:null,
                phone_two:null,
                profession:null,
                dob:null,
                status:'single',
                ministry:this.defaultMinistry(),
                department:'N/A',
                cell:'N/A',
                portfolio:null,
                date_joined:this.todayStr(),
                emergency_contact_name:null,
                emergency_contact_phone:null
            }
        },
        todayStr(){
            const d = new Date(), pad = n => String(n).padStart(2, '0')
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
        },
        // Blocks saving when a phone number is invalid
        phonesValid(){
            this.phoneChecked = true
            const msg = this.phoneErrors.phone || this.phoneErrors.phone_two || this.phoneErrors.emergency_contact_phone
            if (msg) this.$toast.error(msg)
            return !msg
        },
        createMember(){
            if (!this.phonesValid()) return
            this.saving = true
            axios.post('/api/members/', this.member,
                      { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('Member added')
                this.member = this.emptyMember()
                this.phoneChecked = false
                this.getMembers()
                })
            .catch(error =>{
                this.$toast.error(error)
            })
            .finally(() => { this.saving = false })
        },
        updateMember(){
            if (!this.phonesValid()) return
            this.saving = true
            axios.post('/api/members/update/'+this.member.id, this.member,
                      { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('Member updated')
                this.member = this.emptyMember()
                this.phoneChecked = false
                this.update = false
                this.getMembers()
                })
            .catch(error =>{
                this.$toast.error(error)
            })
            .finally(() => { this.saving = false })
        },
        deleteMember(id){
            axios.get('/api/members/delete/'+ id,
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('Member deleted')
                this.getMembers()
            })
            .catch(error =>{
                this.$toast.error(error)
            })
        },
        deleteSelectedItems() {
            const count = this.selectedItems.length
            const deletePromises = this.selectedItems.map(member =>
                axios.delete(`/api/members/delete/${member.id}`,
                { headers:{'Authorization': `Bearer ${this.token}`}}));
            Promise.all(deletePromises)
            .then(responses => {
                this.$toast.success(`${count} member${count === 1 ? '' : 's'} deleted`)
                this.selectedItems = []
                this.selectAll = false
                this.getMembers()
            })
            .catch(error => {
                console.error('Error deleting items', error);
                this.$toast.error(error)
                this.getMembers()
            });
        },
        getMembers(){
            axios.get('/api/members/',
                      { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.members =  response.data
            })
            .catch(error =>{
                console.log(error)
            })
        },
        toDateString(date){
            let options = { year: 'numeric', month: 'long', day: 'numeric' };
            if(date){
                return new Date(date).toLocaleDateString('en-US', options);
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
            this.members = newData
        }else{
            this.getMembers()
        }
        }
    },
}
</script>

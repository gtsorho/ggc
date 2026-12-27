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
            <div class="mb-4">
                <h1 class="h3 mb-1">New membership</h1>
                <p class="text-secondary mb-0">Welcome! Fill in your details below to join the church family. Fields marked <span class="text-danger fw-bold">*</span> are required.</p>
            </div>
            <div class="row cardBg needs-validation mx-0 p-3 p-md-4"   >
                <div class="col-md-12 my-2">
                    <label for="inputName4" class="form-label">Name <span class="text-danger">*</span></label>
                    <input type="text" required v-model="member.name"  class="form-control  form-control-sm" id="inputName4" placeholder="john doe">
                </div>
                <div class="col-md-6 my-2">
                    <label for="inputName4" class="form-label">Location <span class="text-danger">*</span> </label>
                    <input type="text" required v-model="member.location" class="form-control  form-control-sm" id="inputName4" placeholder="Klagon Near ....">
                </div>
                <div class="col-md-6 my-2">
                    <label for="inputName4" class="form-label">Marital Status <span class="text-danger">*</span></label>
                    <select v-model="member.status" class="form-select form-select-sm" aria-label="Default select example">
                        <option selected>Open this select menu</option>
                        <option v-for="(value, i) in statuses" :key="i"  :value="value">{{value}}</option>
                    </select>                        
                </div>
                <div class="col-md-6 my-2">
                    <label for="inputName4" class="form-label">Department  <span class="text-danger">*</span></label>
                    <select v-model="member.department" class="form-select form-select-sm" aria-label="Default select example">
                        <option selected>Open this select menu</option>
                        <option v-for="(value, i) in departments" :key="i"  :value="value">{{value}}</option>
                    </select>                        
                </div>
                <div class="col-md-6 my-2">
                    <label for="inputName4" class="form-label">Ministry  <span class="text-danger">*</span></label>
                    <select v-model="member.ministry" class="form-select form-select-sm" aria-label="Default select example">
                        <option selected>Open this select menu</option>
                        <option v-for="(value, i) in ministries" :key="i"  :value="value">{{value}}</option>
                    </select>                        
                </div>
                <div class="col-md-6 my-2">
                    <label for="inputName4" class="form-label">Cell  <span class="text-danger">*</span></label>
                    <select v-model="member.cell" class="form-select form-select-sm" aria-label="Default select example">
                        <option selected>Open this select menu</option>
                        <option v-for="(value, i) in cells" :key="i"  :value="value">{{value}}</option>
                    </select>                        
                </div>
                    <div class="col-md-4 my-2">
                    <label for="inputName4" class="form-label">Date of Birth <span class="text-danger">*</span></label>
                    <input type="date" v-model="member.dob" required  class="form-control  form-control-sm" id="inputName4" >
                </div>
                <div class="col-md-6 offset-md-3"></div>
                <div class="col-md-6 my-2">
                    <label for="inputName4" class="form-label">Phone 01 <span class="text-danger">*</span></label>
                    <input type="tel" inputmode="tel" autocomplete="tel" required v-model="member.phone" class="form-control  form-control-sm" :class="{ 'is-invalid': phoneErrors.phone }" placeholder="024 xxx xxxx">
                    <div class="invalid-feedback">{{ phoneErrors.phone }}</div>
                </div>
                <div class="col-md-6 my-2">
                    <label for="inputName4" class="form-label">Phone 02 <span class="text-secondary fw-normal">(optional)</span> </label>
                    <input type="tel" inputmode="tel" v-model="member.phone_two"  class="form-control  form-control-sm" :class="{ 'is-invalid': phoneErrors.phone_two }" placeholder="023 xxx xxxx">
                    <div class="invalid-feedback">{{ phoneErrors.phone_two }}</div>
                </div>
                <div class="col-md-8 my-2">
                    <label for="inputName4" class="form-label">Profession <span class="text-danger">*</span></label>
                    <input type="text" v-model="member.profession"  class="form-control  form-control-sm" id="inputName4" placeholder="Officer">
                </div>
                <div class="col-md-4 my-2">
                    <label for="nmJoined" class="form-label">When did you join? <span class="text-secondary fw-normal">(optional)</span></label>
                    <input type="date" v-model="member.date_joined" :max="todayStr()" class="form-control form-control-sm" id="nmJoined">
                </div>
                <div class="col-md-6 my-2">
                    <label for="nmEmName" class="form-label">Emergency contact name <span class="text-secondary fw-normal">(optional)</span></label>
                    <input type="text" v-model="member.emergency_contact_name" maxlength="100" class="form-control form-control-sm" id="nmEmName" placeholder="e.g. Ama Mensah (sister)">
                </div>
                <div class="col-md-6 my-2">
                    <label for="nmEmPhone" class="form-label">Emergency contact phone <span class="text-secondary fw-normal">(optional)</span></label>
                    <input type="tel" inputmode="tel" v-model="member.emergency_contact_phone" class="form-control form-control-sm" :class="{ 'is-invalid': phoneErrors.emergency_contact_phone }" id="nmEmPhone" placeholder="020 xxx xxxx">
                    <div class="invalid-feedback">{{ phoneErrors.emergency_contact_phone }}</div>
                </div>
                <div class="col-md-12 my-2">
                    <label class="form-label">Where do you live? <span class="text-secondary fw-normal">(optional — tap the map)</span></label>
                    <LocationPicker v-model="pin" :key="pickerKey" />
                </div>
                <div class="col-md-12 my-2 d-flex align-items-end justify-content-end ">
                    <div class="my-2">
                        <button class="btn btn-primary px-5" id="inputName4" type="submit" :disabled="saving" @click="createMember()">Submit <i class="bi bi-arrow-right ms-1"></i></button>
                    </div>
                </div>
            </div>
        </div>
    </div>    
</template>
<script>
import axios from 'axios'
import { saveDeviceToken } from '../utils/deviceToken'
import LocationPicker from '../components/locationPicker.vue'
import { phoneError } from '../utils/phone'
import { loadGroups, groupOptions } from '../utils/groups'
export default {
    components: {
        LocationPicker
    },
      props: {
    navData:Object
  },
    data() {
        return {
            statuses:['single','married','child'],
            groups:{ department:[], ministry:[], cell:[] },
            saving:false,
            pickerKey:0,
            pin:{ latitude:null, longitude:null },
            phoneChecked:false,
            member:this.emptyMember(),
            token:null
        }
    },
    computed: {
        // Group lists come from /api/groups
        departments() { return groupOptions(this.groups.department, this.member.department, true) },
        ministries() { return groupOptions(this.groups.ministry, this.member.ministry) },
        cells() { return groupOptions(this.groups.cell, this.member.cell, true) },
        // Errors show once a number is typed, or after a submit attempt
        phoneErrors() {
            const show = v => this.phoneChecked || (v != null && String(v).trim() !== '')
            return {
                phone: show(this.member.phone) ? phoneError(this.member.phone, true) : '',
                phone_two: show(this.member.phone_two) ? phoneError(this.member.phone_two, false) : '',
                emergency_contact_phone: show(this.member.emergency_contact_phone) ? phoneError(this.member.emergency_contact_phone, false) : ''
            }
        }
    },
    created(){
        this.token = this.getCookie('token')
        loadGroups().then(groups => {
            this.groups = groups
            // Default ministry 'youth' may not exist; fall back to the first one
            if (this.member.ministry === 'youth' && !groups.ministry.includes('youth')) {
                this.member.ministry = this.defaultMinistry()
            }
        }).catch(error => this.$toast.error(error))
    },
    methods:{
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
                date_joined:this.todayStr(),
                emergency_contact_name:null,
                emergency_contact_phone:null
            }
        },
        todayStr(){
            const d = new Date(), pad = n => String(n).padStart(2, '0')
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
        },
        createMember(){
            this.phoneChecked = true
            const phoneMsg = this.phoneErrors.phone || this.phoneErrors.phone_two || this.phoneErrors.emergency_contact_phone
            if (phoneMsg) return this.$toast.error(phoneMsg)
            this.saving = true
            // register_device links this phone for automatic attendance check-in
            axios.post('/api/members/', { ...this.member, ...this.pin, register_device: true },
                      { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                saveDeviceToken(response.data.deviceToken)
                this.$toast.success('Welcome! Your membership has been registered.')
                this.member = this.emptyMember()
                this.phoneChecked = false
                this.pin = { latitude:null, longitude:null }
                this.pickerKey++
            })
            .catch(error =>{
                this.$toast.error(error)
            })
            .finally(() => { this.saving = false })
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
}
</script>

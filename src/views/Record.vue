<template >
    <div class="container px-0 mx-0">
        <div class="row  py-2">
            <div class=" col mx-0 ">
                <div class="container ">
                    <form class="row cardBg needs-validation py-2" >
                        <!-- Auto-fill banner -->
                        <div class="col-12" v-if="!update">
                            <div class="prefill-note" :class="{ loading: prefilling }">
                                <i class="bi" :class="prefilling ? 'bi-arrow-repeat spin' : 'bi-magic'"></i>
                                <div class="flex-grow-1 min-w-0">
                                    <template v-if="prefilling">Working out the figures…</template>
                                    <template v-else-if="suggestion">
                                        <strong>Filled in from {{ fmtDay(suggestion.date) }}.</strong>
                                        Check the figures and save.
                                        <ul class="prefill-details">
                                            <li>
                                                <b>Attendance:</b>
                                                <span v-if="suggestion.details.sessions.length">
                                                    {{ suggestion.attendance }} checked in
                                                    <span class="text-secondary">({{ suggestion.details.sessions.map(s => `${s.title}: ${s.count}`).join(', ') }})</span>
                                                </span>
                                                <span v-else class="text-secondary">no attendance session that day</span>
                                            </li>
                                            <li>
                                                <b>VIPs:</b> {{ suggestion.vips }} new member{{ suggestion.vips === 1 ? '' : 's' }} registered
                                                <span class="text-secondary" v-if="suggestion.details.newMembers.length">({{ shortList(suggestion.details.newMembers) }})</span>
                                            </li>
                                            <li>
                                                <b>Income:</b> GHS {{ money(suggestion.income) }} from {{ suggestion.details.incomeEntries }} income entr{{ suggestion.details.incomeEntries === 1 ? 'y' : 'ies' }}
                                                <span class="text-secondary" v-if="suggestion.details.incomeByCategory.length">({{ suggestion.details.incomeByCategory.map(c => `${c.category} ${money(c.total)}`).join(', ') }})</span>
                                                <div class="form-check form-check-inline ms-1 mb-0" v-if="suggestion.tithe > 0">
                                                    <input class="form-check-input" type="checkbox" id="incTithe" v-model="includeTithe" @change="applyIncome">
                                                    <label class="form-check-label" for="incTithe">add tithes (GHS {{ money(suggestion.tithe) }})</label>
                                                </div>
                                            </li>
                                        </ul>
                                        <div v-if="suggestion.existingRecordId" class="text-warning-emphasis mt-1">
                                            <i class="bi bi-exclamation-triangle"></i> There is already a record for this date.
                                            <a href="#" @click.prevent="editExisting">Edit that one instead</a>
                                        </div>
                                    </template>
                                    <template v-else>Couldn't work out the figures. You can still type them in.</template>
                                </div>
                                <button type="button" class="btn btn-sm btn-link p-0 ms-2 text-nowrap" :disabled="prefilling" @click="prefill(record.date)" title="Recalculate from the latest data">
                                    <i class="bi bi-arrow-clockwise"></i> Refresh
                                </button>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <label for="inputName1" class="form-label">Attendance <span v-if="badge('attendance')" class="auto-badge" :class="badge('attendance')" @click="resetField('attendance')">{{ badgeText('attendance') }}</span></label>
                            <input type="number" min="0" step="1" required v-model.number="record.attendance"  class="form-control form-control-sm" id="inputName1" placeholder="256">
                        </div>
                         <div class="col-md-2">
                            <label for="inputName2" class="form-label">VIPs <span v-if="badge('vips')" class="auto-badge" :class="badge('vips')" @click="resetField('vips')">{{ badgeText('vips') }}</span></label>
                            <input type="number" min="0" step="1" required v-model.number="record.vips"  class="form-control form-control-sm" id="inputName2" placeholder="14">
                        </div>
                         <div class="col-md-3">
                            <label for="inputName3" class="form-label">Income <span v-if="badge('income')" class="auto-badge" :class="badge('income')" @click="resetField('income')">{{ badgeText('income') }}</span></label>
                            <input type="number" min="0" step="0.01" required v-model.number="record.income"  class="form-control form-control-sm" id="inputName3" placeholder="2456.00">
                         </div>
                        <div class="col-md-3">
                            <label for="inputName8" class="form-label">Date</label>
                            <input type="date" v-model="record.date" @change="onDateChange" class="form-control form-control-sm" id="inputName8">
                        </div>
                         <div class="col-md-12 d-flex align-items-end justify-content-between">
                            <div class="my-2">
                                <button style="width:1in" class="btn btn-sm btn-outline-warning" v-if="!update" id="inputName4" type="submit" :disabled="saving" @click.prevent="createRecord()"  placeholder="john doe">Save</button>
                                <button style="width:1in" class="btn btn-sm btn-outline-info mx-1" :disabled="saving" @click.prevent="updateRecord()" v-else id="inputName4"  placeholder="john doe">update</button>
                                <button style="width:1in" class="btn btn-sm btn-success" v-if="update" @click.prevent="newRecord()" id="inputName4" placeholder="john doe">+</button>
                            </div>
                        </div>
                    </form>
                </div>
                <div>
                    <div class="table-responsive my-3 cardBg"  style="max-height:70vh">
                        <table class=" table-hover w-100" style="font-size:14px">
                        <thead class="sticky-top top-0">
                            <tr>
                                <th scope="col" style="width: 20px;"> 
                                    <input class="form-check-input"  type="checkbox" v-model="selectAll" @change="selectAllItems" id="flexCheckDefault">
                                </th>
                                <th scope="col">#</th>
                                <th scope="col">Attendance</th>
                                <th scope="col">VIPs</th>
                                <th scope="col">Income</th>
                                <th scope="col" data-stack-title>Date</th>
                                <th scope="col" class="d-flex justify-content-center ">   
                                    <button class="btn btn-outline-danger btn-sm" v-if="selectAll || selectedItems.length > 0" @click="deleteSelectedItems" ><i class="bi bi-trash3"></i></button>
                                    <i class="bi bi-three-dots" v-else></i>                                 
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(record, i) in records" :key="i">
                                <td>
                                    <div class="form-check">
                                        <input class="form-check-input" type="checkbox" v-model="selectedItems" :value="record.id"  id="flexCheckDefault">
                                </div>
                                </td>
                                <td>{{i +1}}</td>
                                <td>{{record.attendance}}</td>
                                <td>{{record.vips}}</td>
                                <td>{{record.income}}</td>
                                <td>{{new Date(record.date).toDateString()}}</td>  
                                <td class="d-flex justify-content-center ">
                                    <button class="btn-outline-warning btn btn-sm m-1" @click="assignRecord(record)"><i class="bi bi-pencil-square"></i></button>
                                    <button class="btn btn-outline-danger btn-sm m-1" @click="deleteRecord(record.id)" ><i class="bi bi-trash3"></i></button>
                                </td>
                            </tr>
                        </tbody>
                        </table>
                    </div>        
                </div>
            </div>
            
            <!-- <div class="col border rounded-1 border-warning">
                <LeftPane/>
            </div> -->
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
            update:false,
            records:[],
            selectedItems: [],
            selectAll: false,
            saving:false,
            record: this.emptyRecord(),
            suggestion:null,   // figures worked out by /api/records/prefill
            prefilling:false,
            includeTithe:false,
            token:null
        }
    },
    mounted(){
        this.token = this.getCookie('token')
        if(this.token) {
            this.getRecords()
            this.prefill()
        }
    },
    methods:{
        selectAllItems() {
            if (this.selectAll) {
                this.selectedItems = this.records.map(record => record.id);
            } else {
                this.selectedItems = [];
            }
        },
        assignRecord(data){
            // copy so editing doesn't change the table row before saving
            this.record = { ...data, date: data.date ? String(data.date).slice(0, 10) : null }
            this.update = true
            this.suggestion = null
        },
        newRecord(){
            this.update = false
            this.record = this.emptyRecord()
            this.prefill()
        },
        // Fill the form from the app's data (check-ins, new members, income).
        // No date → the latest service day without a record, else today.
        async prefill(date){
            if(this.update) return
            this.prefilling = true
            try {
                const res = await axios.get('/api/records/prefill', {
                    params: date ? { date } : {},
                    headers:{'Authorization': `Bearer ${this.token}`}
                })
                if(this.update) return // user started editing a row meanwhile
                const s = res.data
                this.suggestion = s
                this.includeTithe = false
                this.record = { ...this.record, date: s.date, attendance: s.attendance, vips: s.vips, income: this.suggestedIncome() }
            } catch (error) {
                this.suggestion = null
                this.$toast.error(error)
            } finally {
                this.prefilling = false
            }
        },
        onDateChange(){
            if(!this.update && this.record.date) this.prefill(this.record.date)
        },
        suggestedIncome(){
            const s = this.suggestion
            if(!s) return null
            return Math.round((s.income + (this.includeTithe ? s.tithe : 0)) * 100) / 100
        },
        applyIncome(){
            this.record.income = this.suggestedIncome()
        },
        suggested(field){
            if(!this.suggestion) return null
            return field === 'income' ? this.suggestedIncome() : this.suggestion[field]
        },
        // 'auto' when the field still holds the worked-out value, 'edited' when changed
        badge(field){
            if(this.update || !this.suggestion) return null
            return Number(this.record[field]) === Number(this.suggested(field)) && this.record[field] !== '' ? 'auto' : 'edited'
        },
        badgeText(field){
            return this.badge(field) === 'auto' ? 'auto' : `edited · reset to ${this.suggested(field)}`
        },
        resetField(field){
            if(this.badge(field) === 'edited') this.record[field] = this.suggested(field)
        },
        editExisting(){
            const existing = this.records.find(r => r.id === this.suggestion.existingRecordId)
            if(existing) this.assignRecord(existing)
            else this.$toast.error('That record isn\'t in the list. Try refreshing the page.')
        },
        fmtDay(d){
            const [y, m, day] = String(d).split('-').map(Number)
            return new Date(y, m - 1, day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        },
        shortList(names){
            return names.length > 4 ? `${names.slice(0, 4).join(', ')} +${names.length - 4} more` : names.join(', ')
        },
        money(n){
            return Number(n || 0).toFixed(2)
        },
        getType(index){
            return this.typeofDept[index]
        },
        emptyRecord(){
            return {
                attendance:null,
                vips:null,
                income:null,
                date: new Date().toISOString().split('T')[0],
            }
        },
        createRecord(){
            if(this.saving) return
            this.saving = true
            axios.post('/api/records/', this.record,
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('Service record saved')
                this.record = this.emptyRecord()
                this.getRecords()
                this.prefill()
                })
            .catch(error =>{
                this.$toast.error(error)
            })
            .finally(() => {
                this.saving = false
            })
        },
        updateRecord(){
            if(this.saving) return
            this.saving = true
            axios.post('/api/records/update/'+this.record.id, this.record,
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('Service record updated')
                this.newRecord()
                this.getRecords()
                })
            .catch(error =>{
                this.$toast.error(error)
            })
            .finally(() => {
                this.saving = false
            })
        },
        deleteRecord(id){
            axios.get('/api/records/delete/'+ id,
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.$toast.success('Service record deleted')
                this.getRecords()
            })
            .catch(error =>{
                this.$toast.error(error)
            })
        },
        deleteSelectedItems() {
            const deletePromises = this.selectedItems.map(id =>
                axios.delete(`/api/records/delete/${id}`,
                { headers:{'Authorization': `Bearer ${this.token}`}})
            );
            Promise.all(deletePromises)
            .then(responses => {
                this.$toast.success(`${responses.length} record(s) deleted`)
                this.selectedItems = []
                this.selectAll = false
            })
            .catch(error => {
                this.$toast.error(error)
            })
            .finally(() => {
                this.getRecords()
            });
        },
        getRecords(){
            axios.get('/api/records/',
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.records =  response.data.reverse()
            })
            .catch(error =>{
                this.$toast.error(error)
            })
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
            this.records = newData
        }else{
            this.getRecords()
        }
        }
    },
}
</script>
<style scoped>
.min-w-0 { min-width: 0; }
.prefill-note {
    display: flex; align-items: flex-start; gap: .6rem;
    margin: .25rem 0 .5rem; padding: .6rem .8rem;
    border-radius: 10px; background: #eef4ff; border: 1px solid #d6e3ff;
    font-size: .85rem; color: var(--ggc-text-2, #475569);
}
.prefill-note > .bi { color: #2563eb; font-size: 1.05rem; margin-top: .05rem; }
.prefill-details { margin: .3rem 0 0; padding-left: 1.1rem; }
.prefill-details li { margin: .1rem 0; }
.auto-badge {
    display: inline-block; margin-left: .3rem; padding: 0 .4rem;
    border-radius: 6px; font-size: .68rem; font-weight: 600; vertical-align: middle;
}
.auto-badge.auto { background: #e8f7ee; color: #16a34a; }
.auto-badge.edited { background: #fff4d6; color: #b45309; cursor: pointer; }
.spin { display: inline-block; animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
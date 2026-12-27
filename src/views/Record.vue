<template >
    <div class="container px-0 mx-0">
        <div class="row  py-2">
            <div class=" col mx-0 ">
                <div class="container ">
                    <form class="row cardBg needs-validation py-2" >
                        <div class="col-md-3">
                            <label for="inputName1" class="form-label">Attendance</label>
                            <input type="text" required v-model="record.attendance"  class="form-control form-control-sm" id="inputName1" placeholder="256">
                        </div>
                         <div class="col-md-2">
                            <label for="inputName2" class="form-label">VIPs</label>
                            <input type="text" required v-model="record.vips"  class="form-control form-control-sm" id="inputName2" placeholder="14">
                        </div>
                         <div class="col-md-3">
                            <label for="inputName3" class="form-label">Income</label>
                            <input type="text" required v-model="record.income"  class="form-control form-control-sm" id="inputName3" placeholder="2456.00">
                         </div>
                        <div class="col-md-3">
                            <label for="inputName8" class="form-label">Date</label>
                            <input type="date" v-model="record.date"  class="form-control form-control-sm" id="inputName8">
                        </div>
                         <div class="col-md-12 d-flex align-items-end justify-content-between">
                            <div class="my-2">
                                <button style="width:1in" class="btn btn-sm btn-outline-warning" v-if="!update" id="inputName4" type="submit" :disabled="saving" @click.prevent="createRecord()"  placeholder="john doe">Save</button>
                                <button style="width:1in" class="btn btn-sm btn-outline-info mx-1" :disabled="saving" @click.prevent="updateRecord()" v-else id="inputName4"  placeholder="john doe">update</button>
                                <button style="width:1in" class="btn btn-sm btn-success" v-if="update" @click.prevent="update = false, record = emptyRecord()" id="inputName4" placeholder="john doe">+</button>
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
                                <th scope="col">Date</th>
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
            token:null
        }
    },
    mounted(){
        this.token = this.getCookie('token')
        if(this.token) this.getRecords()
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
            this.record = data
            this.update = true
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
                this.record = this.emptyRecord()
                this.update = false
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
<style >
    
</style>
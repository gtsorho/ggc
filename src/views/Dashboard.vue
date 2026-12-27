<template>
  <div class="dashboard">
    <div class="page-header">
      <div>
        <h1>Overview</h1>
        <p>A snapshot of your church's finances and recent services.</p>
      </div>
      <router-link :to="{ name: 'ledgers' }" class="btn btn-sm btn-primary">
        <i class="bi bi-journal-text me-1"></i> Open ledger
      </router-link>
    </div>

    <!-- KPI cards -->
    <div class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
      <div class="col" v-for="(cardx , i) in uppercards" :key="i">
        <Card :card="cardx"/>
      </div>
    </div>

    <!-- Charts -->
    <div class="row g-3 mt-1">
      <div class="col-lg-8">
        <div class="panel h-100 p-3 p-md-4">
          <div class="panel-head">
            <div>
              <p class="panel-title">Monthly {{ chart_cat }}</p>
              <p class="panel-subtitle">Totals per month this year</p>
            </div>
            <select class="form-select form-select-sm w-auto" v-model="chart_cat" aria-label="Chart category">
              <option disabled>Select view</option>
              <option value="Expenses">Expenses</option>
              <option value="Debt">Debts</option>
              <option value="Income">Income</option>
              <option value="Tithe">Tithes</option>
            </select>
          </div>
          <div class="chart-box">
            <Bar v-if="reports" :monthlyData="monthlyDataToBar"/>
            <div v-else class="skeleton"></div>
          </div>
        </div>
      </div>
      <div class="col-lg-4">
        <div class="panel h-100 p-3 p-md-4">
          <div class="panel-head">
            <div>
              <p class="panel-title">{{ pie_cat }} by category</p>
              <p class="panel-subtitle">Where the money goes</p>
            </div>
            <select class="form-select form-select-sm w-auto" v-model="pie_cat" aria-label="Breakdown category">
              <option disabled>Select view</option>
              <option value="Expenses">Expenses</option>
              <option value="Debt">Debts</option>
              <option value="Income">Income</option>
            </select>
          </div>
          <div class="chart-box">
            <Pie v-if="reports" :categoryData="categoryDataToPie" />
            <div v-else class="skeleton"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Recent records -->
    <div class="panel mt-3">
      <div class="panel-head px-3 px-md-4 pt-3 pt-md-4">
        <div>
          <p class="panel-title">Recent service records</p>
          <p class="panel-subtitle">Latest 5 entries</p>
        </div>
        <router-link :to="{ name: 'records' }" class="btn btn-sm btn-outline-primary">View all</router-link>
      </div>
      <div class="table-responsive mt-2" v-if="records.length > 0">
        <table class="w-100">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Date</th>
              <th scope="col">Attendance</th>
              <th scope="col">VIPs</th>
              <th scope="col">Offering</th>
              <th scope="col">Tithe</th>
              <th scope="col">Seed</th>
              <th scope="col">Welfare</th>
              <th scope="col">Thanksgiving</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(record, i) in records.slice(0, 5)" :key="i">
              <td class="text-secondary">{{ i + 1 }}</td>
              <td class="fw-semibold">{{ new Date(record.date).toDateString() }}</td>
              <td>{{ record.attendance }}</td>
              <td>{{ record.vips }}</td>
              <td>{{ record.offering }}</td>
              <td>{{ record.tithe }}</td>
              <td>{{ record.seed }}</td>
              <td>{{ record.welfare }}</td>
              <td>{{ record.thanksgiving }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state">
        <i class="bi bi-inbox"></i>
        <p>No service records yet.</p>
      </div>
    </div>
  </div>
</template>
<script>


import Card from '../components/card.vue'
import Bar from '../components/barchart.vue'
import Pie from '../components/pie.vue'
import axios from 'axios'

export default {
    props: {
      navData:Object
    },
  components: { 
    Bar,
    Card,
    Pie,
  },
    data() {
        return {
            token:null,
            chart_cat:'Income',
            pie_cat:'Income',
            reports:null,
            records:[],
            uppercards:[
              {
                title:'Total Savings',
                amount:'0.00',
                percentage:0,
                comment:'Loading…',
                color:'#16a34a',
                icon:'bi-piggy-bank',
                bgColor:'#e8f7ee'

              },
              {
                title:'Total Owed',
                amount:'0.00',
                percentage:0,
                comment:'Loading…',
                color:'#dc2626',
                icon:'bi-receipt',
                bgColor:'#fdecec'
              },
              {
                title:'Overall Expenses',
                amount:'0.00',
                percentage:0,
                comment:'Loading…',
                color:'#f5b40a',
                icon:'bi-cash-coin',
                bgColor:'#fff4d6'
              }
            ]
        }
    },
    created(){
      this.token =  this.getCookie('token')
      if(this.token) {
        this.getReports()
        this.getRecords()
        this.getClosestDue()
      }
    },
    methods: {
          getRecords(){
            axios.get('/api/records/', 
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.records =  response.data
            })
            .catch(error =>{
                console.log(error)
            })
        },
        getReports(){
          axios.post('/api/dashboards/search','',
            { headers:{'Authorization': `Bearer ${this.token}`}})
          .then(response => {
            const d = response.data
            // MySQL returns SUM() results as strings (or null) — normalise everything to numbers
            const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }

            const balance = num(d.lastEntry?.balance)
            const received = num(d.totalIncomeSum) + num(d.totalTitheSum)
            const expenses = num(d.totalExpensesSum)
            const owed = num(d.totalDebtBalance?.[0]?.totalDebtBalance)
            const paid = num(d.totalPaid?.[0]?.totalPaid)

            const [savings, debt, spend] = this.uppercards

            // Savings: share of everything received (income + tithes) not spent on expenses
            savings.amount = balance.toFixed(2)
            savings.percentage = received > 0 ? this.clampPct(((received - expenses) / received) * 100) : 0
            savings.comment = received > 0
              ? `${savings.percentage}% of income & tithes kept`
              : 'No income or tithes recorded yet'

            // Debt: share of all debt that is still unpaid
            debt.amount = owed.toFixed(2)
            debt.percentage = (owed + paid) > 0 ? this.clampPct((owed / (owed + paid)) * 100) : 0

            // Expenses: share of everything received that has been spent
            spend.amount = expenses.toFixed(2)
            spend.percentage = received > 0 ? this.clampPct((expenses / received) * 100) : 0
            spend.comment = received > 0
              ? `${spend.percentage}% of income & tithes spent`
              : 'No income or tithes recorded yet'

            this.reports = d
          })
          .catch(error =>{
              console.log(error)
          })
        },
        // Next upcoming due date among debts that still have a balance
        getClosestDue(){
          axios.get('/api/debts/',
            { headers:{'Authorization': `Bearer ${this.token}`}})
          .then(response => {
            const debts = Array.isArray(response.data?.[0]) ? response.data[0] : []
            const outstanding = (x) => Number(x.merged ? x.balance : x.amount) || 0
            const startOfToday = new Date().setHours(0, 0, 0, 0)
            const dues = debts
              .filter(x => x.due && outstanding(x) > 0)
              .map(x => new Date(x.due))
              .filter(dt => !isNaN(dt))
            const upcoming = dues.filter(dt => dt >= startOfToday).sort((a, b) => a - b)
            const overdue = dues.filter(dt => dt < startOfToday).length

            const card = this.uppercards[1]
            if (upcoming.length) {
              card.comment = `Next due ${upcoming[0].toDateString()}` + (overdue ? ` · ${overdue} overdue` : '')
            } else if (overdue) {
              card.comment = `${overdue} debt${overdue > 1 ? 's' : ''} overdue`
            } else {
              card.comment = 'No unpaid debts due'
            }
          })
          .catch(error =>{
              this.uppercards[1].comment = 'Due dates unavailable'
              console.log(error)
          })
        },
        clampPct(value){
          return Math.round(Math.min(100, Math.max(0, value)))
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
    computed:{
        monthlyDataToBar(){
            const newArray = Array.from({ length: 12 }, () => 0);
              this.reports[`monthly${this.chart_cat}Sum`].forEach(({ total, month }) => {
                newArray[month - 1] = total;
              });
             return newArray
        },
        categoryDataToPie(){
          const totalsArray = this.reports[`category${this.pie_cat}Sum`].map(item => item.total);
          const categoriesArray = this.reports[`category${this.pie_cat}Sum`].map(item => item.category);

          return [totalsArray, categoriesArray]
        }
      },
    watch:{
      navData(newData, oldData){
      if(newData || newData != null){
          this.incomes = newData
      }else{
          this.getIncomes()
      }
      }
    },
}
</script>
<style scoped>
.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}
.chart-box { position: relative; height: 240px; }
@media (max-width: 767.98px) {
  .chart-box { height: 210px; }
  .panel-head { gap: .6rem; }
}
.skeleton {
  height: 200px;
  border-radius: 12px;
  background: linear-gradient(90deg, #f1f4f9 25%, #e8ecf3 37%, #f1f4f9 63%);
  background-size: 400% 100%;
  animation: shimmer 1.4s ease infinite;
}
@keyframes shimmer { 0% { background-position: 100% 50%; } 100% { background-position: 0 50%; } }
.empty-state { text-align: center; padding: 2.5rem 1rem; color: var(--ggc-text-3); }
.empty-state .bi { font-size: 1.8rem; display: block; margin-bottom: .4rem; }
.empty-state p { margin: 0; font-size: .88rem; }
</style>

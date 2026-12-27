<template>
    <div class="summary" v-if="transactions">
        <div class="summary-head">
            <span class="summary-icon"><i class="bi bi-bar-chart-line"></i></span>
            <div>
                <h2>Account summary</h2>
                <p>Since {{ new Date(transactions[0][0].createdAt).toDateString() }}</p>
            </div>
        </div>

        <div class="balance-card">
            <span>Account balance</span>
            <strong>GHS {{ transactions[2].lastEntryBalance.toFixed(2) }}</strong>
        </div>

        <ul class="stat-list">
            <li>
                <span class="stat-label"><i class="bi bi-arrow-up-right"></i> Total expenditure</span>
                <span class="stat-value">GHS {{ transactions[2].sumDebits }}</span>
            </li>
            <li class="is-alert">
                <span class="stat-label"><i class="bi bi-exclamation-triangle"></i> Outstanding debt</span>
                <span class="stat-value" v-if="debts">GHS {{ debts[1].toFixed(2) }}</span>
            </li>
            <li>
                <span class="stat-label"><i class="bi bi-calendar-event"></i> Closest due date</span>
                <span class="stat-value" v-if="closestDate">{{ new Date(closestDate.due).toDateString() }}</span>
                <span class="stat-value text-muted" v-else>—</span>
            </li>
        </ul>

        <div class="summary-slot" v-if="$slots.default">
            <slot></slot>
        </div>

        <p class="summary-note">
            A quick snapshot of your financial position — balance, spending and upcoming obligations at a glance.
        </p>
    </div>
    <div class="summary" v-else>
        <div class="skeleton-line w-50"></div>
        <div class="skeleton-block"></div>
        <div class="skeleton-line"></div>
        <div class="skeleton-line"></div>
    </div>
</template>
<script>
import axios from 'axios'

export default {
    data() {
        return {
            debts:null,
            transactions:null,
            closestDate:null,
            ledgerhead:{},
            token:null
        }
    },
    created(){
        this.token = this.getCookie('token')
        if(this.token) {
            this.getTransactions()
            this.getDebts()
        }

    },
    methods:{
        getTransactions(){
            axios.get('/api/ledgers/ledgers/'+ 0,
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then((res)=>{
                this.transactions = res.data
            }).catch((err)=>{
                console.log(err)
            })
        },
        getDebts(){
            axios.get('/api/debts/',
            { headers:{'Authorization': `Bearer ${this.token}`}})
            .then(response => {
                this.debts =  response.data
                console.log(response.data)
                this.closestDate = this.findClosestDate(this.debts[0])
            })
            .catch(error =>{
                console.log(error)
            })
        },
        findClosestDate(array) {
            const today = new Date();
            array.sort((a, b) => Math.abs(a.due - today) - Math.abs(b.due - today));
            return array[0];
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
<style scoped>
.summary { display: flex; flex-direction: column; gap: 1rem; }
.summary-head { display: flex; align-items: center; gap: .75rem; }
.summary-head h2 { font-size: 1rem; margin: 0; }
.summary-head p { font-size: .75rem; color: var(--ggc-text-3); margin: 0; }
.summary-icon {
    width: 38px; height: 38px; border-radius: 10px;
    background: var(--ggc-info-soft); color: var(--ggc-navy-600);
    display: inline-flex; align-items: center; justify-content: center; font-size: 1.05rem;
}
.balance-card {
    border-radius: 14px;
    padding: 1rem 1.1rem;
    color: #fff;
    background:
        radial-gradient(240px 120px at 100% 0%, rgba(245, 180, 10, .35), transparent 70%),
        linear-gradient(135deg, var(--ggc-navy-800), var(--ggc-navy-600));
    display: flex; flex-direction: column; gap: .2rem;
}
.balance-card span { font-size: .75rem; color: rgba(255,255,255,.7); font-weight: 500; }
.balance-card strong { font-size: 1.5rem; font-weight: 700; letter-spacing: -.02em; }

.stat-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: .5rem; }
.stat-list li {
    display: flex; justify-content: space-between; align-items: center; gap: .75rem;
    padding: .65rem .8rem;
    border-radius: 10px;
    background: var(--ggc-surface-2);
    border: 1px solid var(--ggc-border);
    font-size: .82rem;
}
.stat-list li.is-alert { background: var(--ggc-danger-soft); border-color: #f8cfcf; }
.stat-list li.is-alert .stat-label, .stat-list li.is-alert .stat-value { color: var(--ggc-danger); }
.stat-label { color: var(--ggc-text-2); display: inline-flex; align-items: center; gap: .45rem; }
.stat-value { font-weight: 650; color: var(--ggc-text); white-space: nowrap; }

.summary-slot {
    text-align: center;
    font-size: .85rem;
    font-weight: 600;
    color: var(--ggc-gold-700);
    background: var(--ggc-gold-100);
    border: 1px dashed #f1d27a;
    border-radius: 10px;
    padding: .65rem .75rem;
}
.summary-note { font-size: .75rem; color: var(--ggc-text-3); margin: 0; }

.skeleton-line, .skeleton-block {
    border-radius: 8px;
    background: linear-gradient(90deg, #f1f4f9 25%, #e8ecf3 37%, #f1f4f9 63%);
    background-size: 400% 100%;
    animation: shimmer 1.4s ease infinite;
}
.skeleton-line { height: 14px; }
.skeleton-block { height: 76px; border-radius: 14px; }
@keyframes shimmer { 0% { background-position: 100% 50%; } 100% { background-position: 0 50%; } }
</style>

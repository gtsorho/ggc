<template>
  <div class="ledger" v-if="ledger.length > 0">
    <!-- Ledger header -->
    <div class="ledger-head panel">
      <div class="ledger-meta">
        <span class="ledger-icon"><i class="bi bi-journal-text"></i></span>
        <div>
          <h2>{{ ledgerhead.title }}</h2>
          <p>{{ ledgerhead.account_name }} · Acc. {{ ledgerhead.account_no }}</p>
        </div>
      </div>
      <div class="ledger-bals">
        <div class="bal">
          <span>Starting balance</span>
          <strong>GHS {{ parseFloat(ledgerhead.start_bal).toFixed(2) }}</strong>
        </div>
        <div class="bal is-closing">
          <span>Closing balance</span>
          <strong>GHS {{ ledgerSums.lastEntryBalance.toFixed(2) }}</strong>
        </div>
        <button
          class="btn btn-primary btn-sm" type="button" ref="sideCanvas" data-bs-toggle="offcanvas" data-bs-target="#offcanvasRight" aria-controls="offcanvasRight">
          <i class="bi bi-plus-lg me-1"></i> New transaction
        </button>
      </div>
    </div>

    <!-- Entries -->
    <div class="panel mt-3 overflow-hidden">
      <div class="table-responsive" style="max-height: 70vh">
        <table class="w-100">
          <thead class="sticky-top">
            <tr>
              <th scope="col">Date</th>
              <th scope="col" data-stack-title>Description</th>
              <th scope="col">Category</th>
              <th scope="col">Ref</th>
              <th scope="col">Acc/Contact</th>
              <th scope="col">Payable / Receivable</th>
              <th scope="col" class="text-end">Credit</th>
              <th scope="col" class="text-end">Debit</th>
              <th scope="col" class="text-end">Balance</th>
              <th scope="col" class="mobile-col" aria-label="Actions"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(transaction, i) in ledger" :key="i" title="Right-click to update or delete" @contextmenu.prevent="showContextMenu($event) , transactionItem = transaction">
              <td class="text-nowrap text-secondary">{{ transaction.createdAt.split("Z")[0].replace("T", " ").slice(0, 16) }}</td>
              <td class="w-25">{{ transaction.description }}</td>
              <td class="text-truncate"><span class="chip chip-info">{{ transaction.category }}</span></td>
              <td v-if="transaction.table_ref" class="text-secondary">{{ transaction.table_ref }}</td>
              <td v-else class="text-secondary">GGC00{{ transaction.id }}</td>
              <td>
                {{
                  transaction.payable_dest == null &&
                  transaction.receivable_src == null
                    ? "-"
                    : transaction.payable_dest
                    ? transaction.payable_dest
                    : transaction.receivable_src
                }}
              </td>
              <td>
                {{
                  transaction.payable_dest == null &&
                  transaction.receivable_src == null
                    ? "-"
                    : transaction.payable_dest
                    ? transaction.payable_dest
                    : transaction.receivable_src
                }}
              </td>
              <td class="text-end num" :class="{ 'is-credit': transaction.credit > 0 }">{{ transaction.credit.toFixed(2) }}</td>
              <td class="text-end num" :class="{ 'is-debit': transaction.debit > 0 }">{{ transaction.debit.toFixed(2) }}</td>
              <td class="text-end num fw-semibold">{{ transaction.balance.toFixed(2) }}</td>
              <!-- Phones have no right-click: this opens the same Update / Delete menu -->
              <td class="mobile-col">
                <button type="button" class="btn btn-sm btn-outline-primary" aria-label="Transaction actions"
                        @click.stop="openRowMenu($event, transaction)">
                  <i class="bi bi-three-dots"></i> Actions
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <nav class="ledger-pager" aria-label="Ledger pages">
        <ul class="pagination pagination-sm justify-content-center">
          <li class="page-item" :class="{ disabled: pagination.currentPage === 1 }">
            <a class="page-link" @click="prevPage"><i class="bi bi-chevron-left"></i></a>
          </li>
          <li v-for="page in pagination.totalPages" :key="page" class="page-item" :class="{ active: page === pagination.currentPage }">
            <a class="page-link" @click="gotoPage(page)">{{ page }}</a>
          </li>
          <li class="page-item" :class="{ disabled: pagination.currentPage === pagination.totalPages }">
            <a class="page-link" @click="nextPage"><i class="bi bi-chevron-right"></i></a>
          </li>
        </ul>
      </nav>
    </div>

    <div v-show="contextMenuVisible" class="context-menu" :style="{ top: `${contextMenuPosition.y}px`, left: `${contextMenuPosition.x}px` }">
      <button type="button" @click="handleContextMenuItem(1)" class="context-item"><i class="bi bi-pencil-square"></i> Update</button>
      <button type="button" @click="handleContextMenuItem(2)" class="context-item is-danger"><i class="bi bi-trash3"></i> Delete</button>
    </div>
  </div>
</template>
<script>
import axios from "axios";

export default {
  props: {},
  emits: ["pagination",'update'],
  data() {
    return {
      ledgerSums:{},
      transactionItem :{},
      contextMenuVisible: false,
      contextMenuPosition: { x: 0, y: 0 },
      pagination: {
        currentPage: 1,
        totalPages: 0,
        limit: 15,
      },
      ledger: [],
      ledgerhead: {},
      token:null
    };
  },
  mounted(){
    this.token = this.getCookie('token')
    if(this.token) this.getTransactions()
  },
  methods: {
    prevPage() {
      if (this.pagination.currentPage > 1) {
        this.pagination.currentPage--;
        this.getTransactions();
      }
    },
    nextPage() {
      if (this.pagination.currentPage < this.pagination.totalPages) {
        this.pagination.currentPage++;
        this.getTransactions();
      }
    },
    gotoPage(page) {
      this.pagination.currentPage = page;
      this.getTransactions();
    },
    getTransactions() {
        axios.get("/api/ledgers/ledgers/" + (this.pagination.currentPage - 1) * this.pagination.limit,
        { headers:{'Authorization': `Bearer ${this.token}`}})
        .then((res) => {
            this.ledger = res.data[0];
            this.pagination.totalPages = Math.ceil(res.data[1] / this.pagination.limit);
            this.ledgerSums = res.data[2]
        })
        .catch((err) => {
          // Load errors (e.g. 409 "No active ledger") are toasted once by the
          // parent Transactions view, so stay silent here to avoid duplicates.
          console.log(err);
        })

        axios.get("/api/ledgers/active",
        { headers:{'Authorization': `Bearer ${this.token}`}})
        .then((res) => {
          this.ledgerhead = res.data;
        })
        .catch((err) => {
          console.log(err);
        });
    },
    assignLedger(data){
      this.tithe = data
    },
    showContextMenu(event) {
      event.preventDefault();
      this.contextMenuPosition = { x: event.clientX, y: event.clientY };
      this.contextMenuVisible = true;
      
      document.addEventListener('click', this.closeContextMenu);
    },
    openRowMenu(event, transaction) {
      this.transactionItem = transaction
      const r = event.currentTarget.getBoundingClientRect()
      // Open above-left of the button, kept inside the screen
      const x = Math.max(8, Math.min(r.right - 170, window.innerWidth - 178))
      const y = Math.max(8, r.top - 96)
      this.closeContextMenu()
      this.contextMenuPosition = { x, y }
      this.contextMenuVisible = true
      document.addEventListener('click', this.closeContextMenu)
    },
    handleContextMenuItem(option) {
      if(option == 1){
        this.$refs.sideCanvas.click()
        this.$emit('update', this.transactionItem)
      }else{
        this.deleteItem(this.transactionItem.id)
      }
      this.closeContextMenu();
    },
    closeContextMenu() {
      this.contextMenuVisible = false;
      document.removeEventListener('click', this.closeContextMenu);
    },
    deleteItem(id){
      console.log(id)
      axios.get('/api/ledgers/delete/'+ id,
      { headers:{'Authorization': `Bearer ${this.token}`}})
      .then(response => {
          this.$toast.success('Entry deleted')
          this.getTransactions()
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
};
</script>
<style scoped>
.ledger-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.1rem 1.25rem;
}
.ledger-meta { display: flex; align-items: center; gap: .8rem; min-width: 0; }
.ledger-meta h2 { font-size: 1.05rem; margin: 0; }
.ledger-meta p { font-size: .8rem; color: var(--ggc-text-3); margin: 0; }
.ledger-icon {
  width: 42px; height: 42px; border-radius: 12px;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--ggc-info-soft); color: var(--ggc-navy-600); font-size: 1.15rem;
}
.ledger-bals { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; }
.bal {
  display: flex; flex-direction: column; line-height: 1.25;
  padding: .45rem .9rem; border-radius: 10px;
  background: var(--ggc-surface-2); border: 1px solid var(--ggc-border);
}
.bal span { font-size: .7rem; color: var(--ggc-text-3); font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
.bal strong { font-size: .95rem; color: var(--ggc-text); }
.bal.is-closing { background: var(--ggc-success-soft); border-color: #c7ecd5; }
.bal.is-closing strong { color: var(--ggc-success); }

.num { font-variant-numeric: tabular-nums; }
.is-credit { color: var(--ggc-success); font-weight: 600; }
.is-debit { color: var(--ggc-danger); font-weight: 600; }

.ledger-pager { padding: .75rem; border-top: 1px solid var(--ggc-border); }

.context-menu {
  position: fixed;
  z-index: 1060;
  min-width: 160px;
  padding: .35rem;
  background: var(--ggc-surface);
  border: 1px solid var(--ggc-border);
  border-radius: 10px;
  box-shadow: var(--ggc-shadow-lg);
  display: flex;
  flex-direction: column;
}
.context-item {
  border: 0;
  background: transparent;
  text-align: left;
  font-size: .83rem;
  padding: .45rem .65rem;
  border-radius: 7px;
  color: var(--ggc-text-2);
  display: flex; align-items: center; gap: .5rem;
}
.context-item:hover { background: var(--ggc-surface-2); color: var(--ggc-text); }
.context-item.is-danger:hover { background: var(--ggc-danger-soft); color: var(--ggc-danger); }

/* Row actions button only exists on phones (stacked cards) */
.mobile-col { display: none; }
@media (max-width: 767.98px) {
  td.mobile-col { display: flex !important; }
}
</style>

<template >
    <div class="container-fluid px-0">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
            <div class="seg-tabs" role="tablist">
                <button v-for="(item, index) in menuItems" :key="index" type="button" role="tab" class="seg-tab" :class="{ active: activeIndex === index }" :aria-selected="activeIndex === index" @click="setActive(index)">
                    <i class="bi" :class="['bi-person-plus', 'bi-people', 'bi-chat-dots'][index]"></i> {{ item }}
                </button>
            </div>
            <span class="chip chip-info" v-if="activeIndex !== 0"><i class="bi bi-check2-square"></i> {{selectedItems.length}} selected · {{ counts.members }} members · {{ counts.visitors }} visitors</span>
        </div>
        <div class="row">
            <div class="col">
                <div v-if="activeIndex == 0">
                    <div class="row needs-validation cardBg mx-0 p-3 p-md-4" >
                        <!-- Important -->
                        <div class="col-12">
                            <p class="form-section-title"><i class="bi bi-person-vcard"></i> Important</p>
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="mName" class="form-label">Name <span class="text-danger">*</span></label>
                            <input type="text" required v-model="member.name" class="form-control form-control-sm" id="mName" placeholder="john doe">
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="mPhone" class="form-label">Phone <span class="text-danger">*</span></label>
                            <input type="tel" inputmode="tel" required v-model="member.phone" class="form-control form-control-sm" :class="{ 'is-invalid': phoneErrors.phone }" id="mPhone" placeholder="024 xxx xxxx">
                            <div class="invalid-feedback">{{ phoneErrors.phone }}</div>
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="mLocation" class="form-label">Location <span class="text-danger">*</span></label>
                            <input type="text" required v-model="member.location" class="form-control form-control-sm" id="mLocation" placeholder="Klagon Near ....">
                        </div>
                        <div class="col-md-6 my-2">
                            <label for="mProfession" class="form-label">Profession <span class="text-danger">*</span></label>
                            <input type="text" v-model="member.profession" required maxlength="100" class="form-control form-control-sm" id="mProfession" placeholder="Tailor">
                        </div>
                        <div class="col-md-4 col-6 my-2">
                            <label for="mDob" class="form-label">Date of Birth <span class="text-danger">*</span></label>
                            <input type="date" v-model="member.dob" required class="form-control form-control-sm" id="mDob">
                        </div>
                        <div class="col-md-4 col-6 my-2">
                            <label for="mStatus" class="form-label">Marital Status</label>
                            <select v-model="member.status" class="form-select form-select-sm" id="mStatus">
                                <option v-for="(value, i) in statuses" :key="i" :value="value">{{value}}</option>
                            </select>
                        </div>
                        <div class="col-md-4 my-2">
                            <label for="mMinistry" class="form-label">Ministry <span class="text-danger">*</span></label>
                            <select v-model="member.ministry" class="form-select form-select-sm" id="mMinistry">
                                <option v-for="(value, i) in ministries" :key="i" :value="value">{{value}}</option>
                            </select>
                        </div>
                        <div class="col-md-4 my-2">
                            <label for="mType" class="form-label">Type</label>
                            <select v-model="member.member_type" class="form-select form-select-sm" id="mType">
                                <option value="member">Member</option>
                                <option value="visitor">Visitor</option>
                            </select>
                        </div>
                        <div class="col-md-4 col-6 my-2">
                            <label for="mDept" class="form-label">Department</label>
                            <select v-model="member.department" class="form-select form-select-sm" id="mDept">
                                <option v-for="(value, i) in departments" :key="i" :value="value">{{value}}</option>
                            </select>
                        </div>
                        <div class="col-md-4 col-6 my-2">
                            <label for="mCell" class="form-label">Cell</label>
                            <select v-model="member.cell" class="form-select form-select-sm" id="mCell">
                                <option v-for="(value, i) in cells" :key="i" :value="value">{{value}}</option>
                            </select>
                        </div>

                        <!-- Extras (optional), collapsible -->
                        <div class="col-12 mt-3">
                            <button type="button" class="extras-toggle" :aria-expanded="showExtras" aria-controls="memberExtras" @click="showExtras = !showExtras">
                                <i class="bi" :class="showExtras ? 'bi-chevron-down' : 'bi-chevron-right'"></i>
                                <span class="form-section-title mb-0"><i class="bi bi-plus-square-dotted"></i> Extras</span>
                                <span class="text-secondary small">optional</span>
                                <span v-if="extrasFilled" class="chip chip-info ms-auto">{{ extrasFilled }} filled</span>
                            </button>
                        </div>
                        <div v-show="showExtras" id="memberExtras" class="col-12">
                            <div class="row">
                                <div class="col-md-6 my-2">
                                    <label for="mPhone2" class="form-label">Second phone</label>
                                    <input type="tel" inputmode="tel" v-model="member.phone_two" class="form-control form-control-sm" :class="{ 'is-invalid': phoneErrors.phone_two }" id="mPhone2" placeholder="023 xxx xxxx">
                                    <div class="invalid-feedback">{{ phoneErrors.phone_two }}</div>
                                </div>
                                <div class="col-md-6 my-2">
                                    <label for="mPortfolio" class="form-label">Portfolio</label>
                                    <input type="text" v-model="member.portfolio" maxlength="100" list="portfolioList" class="form-control form-control-sm" id="mPortfolio" placeholder="e.g. Elder, Deacon, Usher">
                                    <datalist id="portfolioList">
                                        <option v-for="p in portfolios" :key="p" :value="p"></option>
                                    </datalist>
                                </div>
                                <div class="col-md-6 my-2">
                                    <label for="mJoined" class="form-label">Date of joining</label>
                                    <input type="date" v-model="member.date_joined" :max="todayStr()" class="form-control form-control-sm" id="mJoined">
                                </div>
                                <div class="col-md-6 my-2">
                                    <label for="mEmName" class="form-label">Emergency contact name</label>
                                    <input type="text" v-model="member.emergency_contact_name" maxlength="100" class="form-control form-control-sm" id="mEmName" placeholder="e.g. Ama Mensah (sister)">
                                </div>
                                <div class="col-md-6 my-2">
                                    <label for="mEmPhone" class="form-label">Emergency contact phone</label>
                                    <input type="tel" inputmode="tel" v-model="member.emergency_contact_phone" class="form-control form-control-sm" :class="{ 'is-invalid': phoneErrors.emergency_contact_phone }" id="mEmPhone" placeholder="020 xxx xxxx">
                                    <div class="invalid-feedback">{{ phoneErrors.emergency_contact_phone }}</div>
                                </div>
                            </div>
                        </div>

                         <div class="col-md-12 d-flex align-items-end justify-content-between my-2 ">
                            <div>
                                <button style="width:1in" class="btn btn-sm btn-outline-warning" v-if="!update" type="submit" :disabled="saving" @click="createMember()">Save</button>
                                <button style="width:1in" class="btn btn-sm btn-outline-info mx-1" :disabled="saving" @click="updateMember" v-else>update</button>
                                <button style="width:1in" class="btn btn-sm btn-success" v-if="update" @click="update = false, member = emptyMember(), showExtras = false" title="Add a new member">+</button>
                            </div>
                        </div>
                    </div>
                </div>
                <div  v-if="activeIndex == 1">
                    <div class="cardBg filter-bar mb-2">
                        <div class="filter-search">
                            <i class="bi bi-search"></i>
                            <input v-model.trim="filters.q" type="search" class="form-control form-control-sm" placeholder="Search name, phone, location, profession, portfolio…" aria-label="Search members">
                        </div>
                        <div class="filter-selects">
                            <select v-model="filters.type" class="form-select form-select-sm" aria-label="Type">
                                <option value="">Members &amp; visitors</option>
                                <option value="member">Members only</option>
                                <option value="visitor">Visitors only</option>
                            </select>
                            <select v-model="filters.ministry" class="form-select form-select-sm" aria-label="Ministry">
                                <option value="">All ministries</option>
                                <option v-for="g in filterOptions.ministry" :key="g" :value="g">{{ g }}</option>
                            </select>
                            <select v-model="filters.cell" class="form-select form-select-sm" aria-label="Cell">
                                <option value="">All cells</option>
                                <option v-for="g in filterOptions.cell" :key="g" :value="g">{{ g }}</option>
                            </select>
                            <select v-model="filters.department" class="form-select form-select-sm" aria-label="Department">
                                <option value="">All departments</option>
                                <option v-for="g in filterOptions.department" :key="g" :value="g">{{ g }}</option>
                            </select>
                            <select v-model="filters.status" class="form-select form-select-sm" aria-label="Marital status">
                                <option value="">Any marital status</option>
                                <option v-for="st in statuses" :key="st" :value="st">{{ st }}</option>
                            </select>
                            <select v-model="filters.birthMonth" class="form-select form-select-sm" aria-label="Birthday month">
                                <option value="">Any birthday month</option>
                                <option v-for="(m, i) in monthNames" :key="m" :value="String(i)">Born in {{ m }}</option>
                            </select>
                            <select v-model="filters.joined" class="form-select form-select-sm" aria-label="Joined">
                                <option value="">Joined any time</option>
                                <option value="30">Joined in the last 30 days</option>
                                <option value="90">Joined in the last 3 months</option>
                                <option value="365">Joined in the last year</option>
                            </select>
                            <select v-model="filters.missing" class="form-select form-select-sm" aria-label="Missing details">
                                <option value="">All details</option>
                                <option value="portfolio">Has a portfolio</option>
                                <option value="no_emergency">No emergency contact</option>
                                <option value="no_pin">Not on the map</option>
                            </select>
                        </div>
                        <div class="filter-foot">
                            <span class="small text-secondary">
                                Showing <strong>{{ filteredMembers.length }}</strong> of {{ members.length }}
                            </span>
                            <button v-if="filtersActive" type="button" class="btn btn-link btn-sm p-0" @click="clearFilters">Clear filters</button>
                        </div>
                    </div>
                    <div class="table-responsive cardBg"  style="max-height:70vh">
                                                    <table class="w-100">
                            <thead class="sticky-top top-0">
                                <tr class="">
                                    <th scope="col" style="width: 20px;"> 
                                        <input class="form-check-input"  type="checkbox" v-model="selectAll" @change="selectAllItems" id="flexCheckDefault">
                                    </th>
                                    <th scope="col">#</th>
                                    <th scope="col">Name</th>
                                    <th scope="col">Type</th>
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
                            <tr v-for="(member, i) in filteredMembers" :key="member.id || i" class="member-row" @click="onRowClick($event, member)">
                                <td>
                                    <div class="form-check">
                                        <input class="form-check-input" type="checkbox" v-model="selectedItems" :value="member"  id="flexCheckDefault">
                                </div>
                                </td>
                                <td>{{i +1}}</td>
                                <td><a href="#" class="member-link" @click.prevent.stop="preview = member">{{member.name}}</a></td>
                                <td><span class="chip" :class="member.member_type === 'visitor' ? 'chip-warning' : 'chip-success'">{{ member.member_type === 'visitor' ? 'Visitor' : 'Member' }}</span></td>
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
                                    <button class="btn btn-outline-secondary btn-sm m-1" title="View" @click="preview = member"><i class="bi bi-eye"></i></button>
                                    <button class="btn-outline-warning btn btn-sm m-1" title="Edit" @click="assignMember(member)"><i class="bi bi-pencil-square"></i></button>
                                    <button class="btn btn-outline-danger btn-sm m-1" @click="deleteMember(member.id)" ><i class="bi bi-trash3"></i></button>
                                </td>
                            </tr>
                            <tr v-if="!filteredMembers.length">
                                <td colspan="17" class="text-center text-secondary py-4">
                                    {{ members.length ? 'No one matches these filters.' : 'No members yet.' }}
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

        <!-- Member preview -->
        <div v-if="preview" class="mpv-backdrop" @click.self="preview = null">
            <div class="mpv-card" role="dialog" aria-modal="true" :aria-label="`Member: ${preview.name}`">
                <div class="mpv-head">
                    <span class="mpv-avatar">{{ initials(preview.name) }}</span>
                    <div class="min-w-0 flex-grow-1">
                        <h2 class="mpv-name">{{ preview.name }}</h2>
                        <span v-if="preview.portfolio" class="mpv-portfolio">{{ preview.portfolio }}</span>
                        <span class="chip ms-1" :class="preview.member_type === 'visitor' ? 'chip-warning' : 'chip-success'">{{ preview.member_type === 'visitor' ? 'Visitor' : 'Member' }}</span>
                        <div class="mpv-tags">
                            <span class="chip chip-info text-capitalize">{{ preview.ministry }}</span>
                            <span v-if="hasValue(preview.department)" class="chip text-capitalize">{{ preview.department }}</span>
                            <span v-if="hasValue(preview.cell)" class="chip text-capitalize">{{ preview.cell }}</span>
                        </div>
                    </div>
                    <button type="button" class="btn-close" aria-label="Close" @click="preview = null"></button>
                </div>

                <dl class="mpv-list">
                    <dt><i class="bi bi-telephone"></i> Phone</dt>
                    <dd>
                        <a :href="`tel:${telOf(preview.phone)}`">{{ preview.phone }}</a>
                        <template v-if="preview.phone_two"> · <a :href="`tel:${telOf(preview.phone_two)}`">{{ preview.phone_two }}</a></template>
                    </dd>
                    <dt><i class="bi bi-geo-alt"></i> Location</dt>
                    <dd>{{ preview.location || '—' }} <span v-if="preview.latitude != null" class="text-secondary small">(pinned on map)</span></dd>
                    <dt><i class="bi bi-cake2"></i> Birthday</dt>
                    <dd>{{ preview.dob ? `${toDateString(preview.dob)} · ${ageOf(preview.dob)} yrs` : '—' }}</dd>
                    <dt><i class="bi bi-heart"></i> Status</dt>
                    <dd class="text-capitalize">{{ preview.status || '—' }}</dd>
                    <dt><i class="bi bi-briefcase"></i> Profession</dt>
                    <dd>{{ preview.profession || '—' }}</dd>
                    <dt><i class="bi bi-award"></i> Portfolio</dt>
                    <dd>{{ preview.portfolio || '—' }}</dd>
                    <dt><i class="bi bi-calendar-check"></i> Joined</dt>
                    <dd>{{ preview.date_joined ? toDateString(preview.date_joined) : '—' }}</dd>
                </dl>

                <div class="mpv-emergency">
                    <p class="form-section-title mb-1"><i class="bi bi-person-heart"></i> Emergency contact</p>
                    <template v-if="preview.emergency_contact_name || preview.emergency_contact_phone">
                        <span>{{ preview.emergency_contact_name || '—' }}</span>
                        <a v-if="preview.emergency_contact_phone" :href="`tel:${telOf(preview.emergency_contact_phone)}`" class="ms-2">
                            <i class="bi bi-telephone"></i> {{ preview.emergency_contact_phone }}
                        </a>
                    </template>
                    <span v-else class="text-secondary">Not added</span>
                </div>

                <div class="mpv-messages">
                    <p class="form-section-title mb-1"><i class="bi bi-envelope"></i> Recent messages</p>
                    <div v-if="previewMessages === null" class="small text-secondary">Loading…</div>
                    <div v-else-if="!previewMessages.length" class="small text-secondary">No messages sent yet.</div>
                    <ul v-else class="mpv-msg-list">
                        <li v-for="msg in previewMessages.slice(0, 5)" :key="msg.id">
                            <span class="chip" :class="msgChip[msg.status]">{{ msgLabel[msg.status] }}</span>
                            <span class="small text-truncate flex-grow-1" :title="msg.text">{{ msg.text }}</span>
                            <router-link v-if="msg.sms_batch" :to="{ name: 'messages', query: { batch: msg.sms_batch.id } }" class="small text-nowrap">{{ shortDate(msg.createdAt) }}</router-link>
                        </li>
                    </ul>
                </div>

                <div class="mpv-actions">
                    <button v-if="preview.member_type === 'visitor'" type="button" class="btn btn-sm btn-success me-auto" :disabled="changingType" @click="setType(preview, 'member')">
                        <i class="bi bi-person-check me-1"></i> Make member
                    </button>
                    <button v-else type="button" class="btn btn-sm btn-link text-secondary me-auto px-0" :disabled="changingType" @click="setType(preview, 'visitor')">Mark as visitor</button>
                    <a :href="`tel:${telOf(preview.phone)}`" class="btn btn-sm btn-outline-primary"><i class="bi bi-telephone-outbound me-1"></i> Call</a>
                    <button type="button" class="btn btn-sm btn-primary" @click="assignMember(preview); preview = null"><i class="bi bi-pencil-square me-1"></i> Edit</button>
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
            showExtras:false,
            preview:null,   // member shown in the preview card
            changingType:false,
            previewMessages:null,
            msgLabel:{ pending:'Sending', sent:'Sent', delivered:'Delivered', failed:'Failed', skipped:'Skipped' },
            msgChip:{ pending:'', sent:'chip-info', delivered:'chip-success', failed:'chip-danger', skipped:'chip-warning' },
            filters:{ q:'', type:'', ministry:'', cell:'', department:'', status:'', birthMonth:'', joined:'', missing:'' },
            monthNames:['January','February','March','April','May','June','July','August','September','October','November','December'],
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
        // How many optional fields have a value (date joined counts only if changed from today)
        extrasFilled() {
            const m = this.member
            const filled = ['phone_two', 'portfolio', 'emergency_contact_name', 'emergency_contact_phone']
                .filter(k => m[k] != null && String(m[k]).trim() !== '').length
            return filled + (m.date_joined && m.date_joined !== this.todayStr() ? 1 : 0)
        },
        counts() {
            const visitors = this.members.filter(m => m.member_type === 'visitor').length
            return { visitors, members: this.members.length - visitors }
        },
        // Values present in the loaded list, for the filter dropdowns
        filterOptions() {
            const values = field => [...new Set(this.members.map(m => m[field]).filter(v => v && String(v).toUpperCase() !== 'N/A'))]
                .sort((a, b) => String(a).localeCompare(String(b)))
            return { ministry: values('ministry'), cell: values('cell'), department: values('department') }
        },
        filtersActive() {
            return Object.values(this.filters).some(v => v !== '')
        },
        filteredMembers() {
            const f = this.filters
            const q = f.q.toLowerCase()
            const qDigits = q.replace(/\D/g, '')
            const since = f.joined ? Date.now() - Number(f.joined) * 86400000 : null
            return this.members.filter(m => {
                if (f.type && (m.member_type || 'member') !== f.type) return false
                if (f.ministry && m.ministry !== f.ministry) return false
                if (f.cell && m.cell !== f.cell) return false
                if (f.department && m.department !== f.department) return false
                if (f.status && m.status !== f.status) return false
                if (f.birthMonth !== '') {
                    const d = m.dob ? new Date(m.dob) : null
                    if (!d || isNaN(d) || d.getUTCMonth() !== Number(f.birthMonth)) return false
                }
                if (since) {
                    const j = m.date_joined ? new Date(m.date_joined) : null
                    if (!j || j.getTime() < since) return false
                }
                if (f.missing === 'portfolio' && !m.portfolio) return false
                if (f.missing === 'no_emergency' && (m.emergency_contact_name || m.emergency_contact_phone)) return false
                if (f.missing === 'no_pin' && m.latitude != null) return false
                if (q) {
                    const text = [m.name, m.location, m.profession, m.portfolio, m.ministry, m.cell, m.department, m.emergency_contact_name]
                        .filter(Boolean).join(' ').toLowerCase()
                    const phones = [m.phone, m.phone_two].filter(Boolean).join(' ').replace(/\D/g, '')
                    if (!text.includes(q) && !(qDigits.length >= 3 && phones.includes(qDigits))) return false
                }
                return true
            })
        },
        // Portfolios already in use, offered as suggestions
        portfolios() {
            return [...new Set(this.members.map(m => m.portfolio).filter(Boolean))].sort()
        }
    },
    mounted(){
        window.addEventListener('keydown', this.onKeydown)
    },
    beforeUnmount(){
        window.removeEventListener('keydown', this.onKeydown)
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
                this.selectedItems = this.filteredMembers.map(member => member);
            } else {
                this.selectedItems = [];
            }
        },
        assignMember(data){
            // copy so the table row doesn't change before saving; date inputs need YYYY-MM-DD
            const day = v => v ? String(v).slice(0, 10) : null
            this.member = { ...data, dob: day(data.dob), date_joined: day(data.date_joined) }
            this.update = true
            this.showExtras = this.extrasFilled > 0 // open Extras when the member has some
            this.activeIndex = 0 // the form is on the first tab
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
                member_type:'member',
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
            if (!String(this.member.profession || '').trim()) { this.$toast.error('Profession is required'); return false }
            const msg = this.phoneErrors.phone || this.phoneErrors.phone_two || this.phoneErrors.emergency_contact_phone
            // the problem may be in the collapsed Extras section
            if (!this.phoneErrors.phone && msg) this.showExtras = true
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
        shortDate(d){
            return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
        },
        async loadPreviewMessages(m){
            this.previewMessages = null
            try {
                const { data } = await axios.get(`/api/sms/member/${m.id}`, { headers:{'Authorization': `Bearer ${this.token}`}})
                if (this.preview && this.preview.id === m.id) this.previewMessages = data
            } catch (e) {
                this.previewMessages = []
            }
        },
        clearFilters(){
            this.filters = { q:'', type:'', ministry:'', cell:'', department:'', status:'', birthMonth:'', joined:'', missing:'' }
        },
        async setType(m, type){
            if (type === 'visitor' && !confirm(`Mark ${m.name} as a visitor?`)) return
            this.changingType = true
            try {
                const { data } = await axios.post(`/api/members/type/${m.id}`, { member_type: type }, { headers:{'Authorization': `Bearer ${this.token}`}})
                Object.assign(m, data)
                this.$toast.success(type === 'member' ? `${m.name} is now a member` : `${m.name} marked as a visitor`)
            } catch (error) {
                this.$toast.error(error)
            } finally {
                this.changingType = false
            }
        },
        // Clicking a row opens the preview (but not clicks on its checkbox, buttons or links)
        onRowClick(e, member){
            if (e.target.closest('input, button, a, label')) return
            this.preview = member
        },
        onKeydown(e){
            if (e.key === 'Escape' && this.preview) this.preview = null
        },
        initials(name){
            return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('')
        },
        telOf(phone){
            return String(phone || '').replace(/[^\d+]/g, '')
        },
        hasValue(v){
            return v && String(v).trim().toUpperCase() !== 'N/A'
        },
        ageOf(dob){
            const d = new Date(dob), now = new Date()
            let age = now.getFullYear() - d.getFullYear()
            if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) age--
            return age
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
        preview(m){
            if (m) this.loadPreviewMessages(m)
        },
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
<style scoped>
.min-w-0 { min-width: 0; }
.member-row { cursor: pointer; }
.filter-bar { padding: .75rem; display: grid; gap: .55rem; }
.filter-search { position: relative; }
.filter-search .bi { position: absolute; left: .65rem; top: 50%; transform: translateY(-50%); color: var(--ggc-text-3); font-size: .85rem; }
.filter-search input { padding-left: 2rem; }
.filter-selects { display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: .45rem; }
.filter-selects .form-select { text-transform: capitalize; }
.filter-foot { display: flex; align-items: center; gap: .75rem; }
.member-link { font-weight: 600; text-decoration: none; color: inherit; }
.member-link:hover { color: #2563eb; text-decoration: underline; }

.mpv-backdrop {
    position: fixed; inset: 0; z-index: 1060;
    display: flex; align-items: center; justify-content: center;
    padding: 1rem; background: rgba(15, 23, 42, .45);
}
.mpv-card {
    width: 100%; max-width: 480px; max-height: 92vh; overflow-y: auto;
    background: #fff; border-radius: 16px; padding: 1.25rem 1.35rem;
    box-shadow: 0 20px 50px rgba(15, 23, 42, .25);
}
.mpv-head { display: flex; align-items: flex-start; gap: .85rem; margin-bottom: 1rem; }
.mpv-avatar {
    width: 52px; height: 52px; border-radius: 50%; flex-shrink: 0;
    display: grid; place-items: center; font-weight: 700;
    background: #e8f0fe; color: #2563eb;
}
.mpv-name { font-size: 1.15rem; margin: 0; line-height: 1.25; display: inline; }
.mpv-portfolio {
    display: inline-block; margin-left: .4rem; padding: .05rem .5rem; border-radius: 999px;
    background: #fff4d6; color: #b45309; font-size: .72rem; font-weight: 600; vertical-align: middle;
}
.mpv-tags { display: flex; flex-wrap: wrap; gap: .3rem; margin-top: .4rem; }
.mpv-list { display: grid; grid-template-columns: max-content 1fr; gap: .45rem 1rem; margin: 0; font-size: .88rem; }
.mpv-list dt { font-weight: 500; color: var(--ggc-text-3); white-space: nowrap; }
.mpv-list dt .bi { margin-right: .3rem; }
.mpv-list dd { margin: 0; overflow-wrap: anywhere; }
.mpv-emergency {
    margin-top: 1rem; padding: .7rem .85rem; border-radius: 10px;
    background: #fdf2f2; border: 1px solid #f7d4d4; font-size: .88rem;
}
.mpv-messages { margin-top: 1rem; }
.mpv-msg-list { list-style: none; padding: 0; margin: 0; }
.mpv-msg-list li { display: flex; align-items: center; gap: .5rem; padding: .3rem 0; border-bottom: 1px solid var(--ggc-border); min-width: 0; }
.mpv-msg-list li:last-child { border-bottom: 0; }
.mpv-actions { display: flex; justify-content: flex-end; gap: .5rem; margin-top: 1rem; }
@media (max-width: 575px) {
    .mpv-backdrop { align-items: flex-end; padding: 0; }
    .mpv-card { max-width: none; border-radius: 16px 16px 0 0; }
}
</style>

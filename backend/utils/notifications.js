// Automatic SMS switched on in Settings → Notifications:
//   - tithe receipts: each payer gets their own receipt when tithes are merged
//   - birthday wishes: once a day at the chosen time
//   - event reminders: to all members, a set time before each event
// Birthday and event checks run on the scheduler's one-minute timer.
// Each send is claimed in the database first, so it can't go out twice.
const { Op } = require('sequelize')
const db = require('../models')
const { sendToMembers, createBatch } = require('./bulkSms')

const pad = n => String(n).padStart(2, '0')
const localDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const MEMBER_ATTRS = ['id', 'name', 'phone', 'ministry', 'cell', 'department', 'portfolio', 'location', 'dob']

// Variables each message type adds, with sample values for previews
const EXTRA_VARIABLES = {
    tithe: ['amount', 'date', 'receipt_no'],
    birthday: ['age'],
    event: ['event', 'date', 'time']
}

async function getSettings() {
    let s = await db.notification_setting.findOne({ order: [['id', 'ASC']] })
    if (!s) s = await db.notification_setting.create({})
    return s
}

async function log(kind, label, result) {
    try {
        await db.notification_log.create({
            kind, label: String(label || '').slice(0, 150),
            recipients: result.recipients, sent: result.sent, failed: result.failed,
            skipped: result.skipped, error: result.error
        })
    } catch (error) {
        console.error('Could not save notification log:', error.message)
    }
    console.log(`Notification ${kind} (${label}): ${result.recipients} recipients, ` +
        `${result.sent} sent, ${result.failed} failed, ${result.skipped} skipped`)
}

const fmtDate = d => new Date(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const fmtTime = d => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

// ---- tithe receipts -------------------------------------------------------

// Called after a merge with the tithes (each including its member). Never throws.
async function sendTitheReceipts(tithes) {
    try {
        const settings = await getSettings()
        if (!settings.tithe_enabled || !tithes.length) return null
        const items = tithes.filter(t => t.member).map(t => ({
            member: t.member,
            extra: {
                amount: Number(t.amount || 0).toFixed(2),
                date: fmtDate(t.date),
                receipt_no: `TTE0${t.id}`
            }
        }))
        const batch = await createBatch('tithe', `Tithe receipts (${tithes.length} tithe${tithes.length === 1 ? '' : 's'})`)
        const result = await sendToMembers(items, settings.tithe_template || '', { batch })
        result.skipped += tithes.length - items.length
        result.recipients = tithes.length
        await log('tithe', `${tithes.length} tithe${tithes.length === 1 ? '' : 's'} merged`, result)
        return result
    } catch (error) {
        console.error('Tithe receipts failed:', error.message || error)
        return null
    }
}

// ---- birthdays ------------------------------------------------------------

function birthdaysOn(members, day) {
    // Dates of birth are stored as midnight UTC of the chosen day
    return members.filter(m => {
        const d = new Date(m.dob)
        return m.dob && !isNaN(d) && d.getUTCMonth() === day.getMonth() && d.getUTCDate() === day.getDate()
    })
}

// Birthdays today and over the next `days` days, soonest first
async function upcomingBirthdays(now = new Date(), days = 7) {
    const members = await db.member.findAll({ where: { dob: { [Op.ne]: null } }, attributes: MEMBER_ATTRS, order: [['name', 'ASC']] })
    const list = []
    for (let i = 0; i <= days; i++) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
        for (const m of birthdaysOn(members, day)) {
            list.push({ id: m.id, name: m.name, date: localDate(day), in_days: i, age: ageOn(m.dob, day) })
        }
    }
    return list
}

async function todaysBirthdays(now = new Date()) {
    const members = await db.member.findAll({ where: { dob: { [Op.ne]: null } }, attributes: MEMBER_ATTRS, order: [['name', 'ASC']] })
    return birthdaysOn(members, now)
}

function ageOn(dob, day) {
    const d = new Date(dob)
    let age = day.getFullYear() - d.getUTCFullYear()
    if (day.getMonth() < d.getUTCMonth() || (day.getMonth() === d.getUTCMonth() && day.getDate() < d.getUTCDate())) age--
    return age
}

function birthdayTimeToday(settings, now) {
    const [h, m] = String(settings.birthday_time || '07:00').split(':').map(Number)
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), h || 0, m || 0)
}

async function birthdayTick(settings, now) {
    if (!settings.birthday_enabled) return
    const today = localDate(now)
    if (settings.birthday_last_date === today || now < birthdayTimeToday(settings, now)) return
    // Claim today's send (only one claim can succeed)
    const [claimed] = await db.notification_setting.update(
        { birthday_last_date: today },
        { where: { id: settings.id, [Op.or]: [{ birthday_last_date: null }, { birthday_last_date: { [Op.ne]: today } }] } }
    )
    if (!claimed) return
    const members = await todaysBirthdays(now)
    if (!members.length) return
    const batch = await createBatch('birthday', `Birthdays on ${today}`)
    const result = await sendToMembers(members.map(m => ({ member: m, extra: { age: ageOn(m.dob, now) } })), settings.birthday_template || '', { batch })
    await log('birthday', `Birthdays on ${today}`, result)
}

// ---- event reminders --------------------------------------------------------

function dueEventsWhere(settings, now) {
    const lead = Math.max(1, Number(settings.event_lead_minutes) || 1440)
    return {
        reminder_sent_at: null,
        completed: { [Op.not]: true },
        recurring: { [Op.not]: true },
        start_date: { [Op.gt]: now, [Op.lte]: new Date(now.getTime() + lead * 60000) }
    }
}

async function eventTick(settings, now) {
    if (!settings.event_enabled) return
    const events = await db.event.findAll({ where: dueEventsWhere(settings, now), order: [['start_date', 'ASC']] })
    if (!events.length) return
    let members = null
    for (const event of events) {
        // Claim this event's reminder (only one claim can succeed)
        const [claimed] = await db.event.update({ reminder_sent_at: now }, { where: { id: event.id, reminder_sent_at: null } })
        if (!claimed) continue
        members = members || await db.member.findAll({ attributes: MEMBER_ATTRS, order: [['name', 'ASC']] })
        const extra = { event: event.subject || 'our event', date: fmtDate(event.start_date), time: fmtTime(event.start_date) }
        const batch = await createBatch('event', `Reminder: ${event.subject || 'event'}`)
        const result = await sendToMembers(members.map(m => ({ member: m, extra })), settings.event_template || '', { batch })
        await log('event', event.subject || `Event ${event.id}`, result)
    }
}

// ---- timer ------------------------------------------------------------------

let ticking = false

// Called every minute by the scheduler. Never throws.
async function tick(now = new Date()) {
    if (ticking) return
    ticking = true
    try {
        const settings = await getSettings()
        await birthdayTick(settings, now)
        await eventTick(settings, now)
    } catch (error) {
        console.error('Notification check failed:', error.message || error)
    } finally {
        ticking = false
    }
}

module.exports = {
    EXTRA_VARIABLES, getSettings, sendTitheReceipts, todaysBirthdays, upcomingBirthdays, birthdayTimeToday,
    dueEventsWhere, tick, localDate
}

// Scheduled SMS: sends each enabled schedule at its day/time.
//
// - Checks every minute. An occurrence counts as due from its time until
//   CATCH_UP later, so a restart or redeploy around send time still sends,
//   but last week's message is never sent days late.
// - Each occurrence has a key ('YYYY-MM-DD HH:MM'). It is claimed by saving
//   it on the schedule and by a unique (schedule, run_key) row, so it is
//   sent once only, even after restarts.
// - Times are server local time: set TZ=Africa/Accra on the container.
const { Op, UniqueConstraintError } = require('sequelize')
const db = require('../models')
const { sendToMembers, createBatch } = require('./bulkSms')
const followup = require('./followup')
const notifications = require('./notifications')

const MINUTE = 60 * 1000
const CATCH_UP = 3 * 60 * MINUTE
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const pad = n => String(n).padStart(2, '0')
const localDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const runKeyOf = d => `${localDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`

function httpError(message, status = 400) {
    return Object.assign(new Error(message), { status, expose: true })
}

function parseDays(days) {
    return String(days || '').split(',').map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6)
}

// Date at the schedule's time on the given local day
function atTime(day, time) {
    const [h, m] = String(time || '00:00').split(':').map(Number)
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h || 0, m || 0, 0, 0)
}

function dateFromYmd(ymd) {
    const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number)
    return new Date(y, m - 1, d)
}

// The most recent occurrence at or before `now` (no age limit), or null
function lastOccurrence(s, now = new Date()) {
    if (s.schedule_type === 'once') {
        if (!s.run_date) return null
        const at = atTime(dateFromYmd(s.run_date), s.time)
        return at <= now ? at : null
    }
    const days = parseDays(s.days)
    if (!days.length) return null
    for (let i = 0; i <= 7; i++) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
        if (!days.includes(day.getDay())) continue
        const at = atTime(day, s.time)
        if (at <= now) return at
    }
    return null
}

// The occurrence that should be sent now, or null
function dueOccurrence(s, now = new Date()) {
    const at = lastOccurrence(s, now)
    if (!at || now - at > CATCH_UP) return null
    return s.last_run_key === runKeyOf(at) ? null : at
}

// The next time it will send, or null
function nextRun(s, now = new Date()) {
    if (!s.enabled) return null
    const due = dueOccurrence(s, now)
    if (due) return due // about to go out
    if (s.schedule_type === 'once') {
        if (!s.run_date) return null
        const at = atTime(dateFromYmd(s.run_date), s.time)
        return at > now ? at : null
    }
    const days = parseDays(s.days)
    for (let i = 0; i <= 7; i++) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
        if (!days.includes(day.getDay())) continue
        const at = atTime(day, s.time)
        if (at > now) return at
    }
    return null
}

// When a schedule is created, edited or switched on, an occurrence that has
// already passed must not fire straight away: mark it as handled.
function skipPastOccurrence(s, now = new Date()) {
    const at = lastOccurrence(s, now)
    if (at) s.last_run_key = runKeyOf(at)
}

// "Every Saturday at 17:00", "Mon, Wed at 06:30", "Once on 2027-01-02 at 09:00"
function describeWhen(s) {
    if (s.schedule_type === 'once') return `Once on ${s.run_date} at ${s.time}`
    const days = parseDays(s.days).sort()
    if (days.length === 7) return `Every day at ${s.time}`
    const names = days.map(d => days.length === 1 ? DAY_NAMES[d] : DAY_NAMES[d].slice(0, 3))
    return `${days.length === 1 ? 'Every ' : ''}${names.join(', ')} at ${s.time}`
}

// Members the schedule goes to (before phone checks)
async function resolveRecipients(s, now = new Date()) {
    const attributes = ['id', 'name', 'phone', 'ministry', 'cell', 'department', 'portfolio', 'location', 'dob', 'member_type']
    switch (s.audience) {
        case 'members':
        case 'visitors':
            return db.member.findAll({ where: { member_type: s.audience === 'visitors' ? 'visitor' : 'member' }, attributes, order: [['name', 'ASC']] })
        case 'attendees_today': {
            // Checked in (QR or by hand) to any session dated today
            const sessions = await db.attendance_session.findAll({ where: { date: localDate(now) }, attributes: ['id'], raw: true })
            if (!sessions.length) return []
            const rows = await db.attendance.findAll({
                where: { attendanceSessionId: { [Op.in]: sessions.map(x => x.id) } },
                attributes: ['memberId'], raw: true
            })
            const where = { id: { [Op.in]: [...new Set(rows.map(r => r.memberId))] } }
            if (s.audience_value === 'member' || s.audience_value === 'visitor') where.member_type = s.audience_value
            return db.member.findAll({ where, attributes, order: [['name', 'ASC']] })
        }
        case 'ministry':
        case 'cell':
        case 'department':
            return db.member.findAll({ where: { [s.audience]: s.audience_value }, attributes, order: [['name', 'ASC']] })
        case 'birthdays': {
            // Dates of birth are stored as midnight UTC of the chosen day
            const members = await db.member.findAll({ where: { dob: { [Op.ne]: null } }, attributes, order: [['name', 'ASC']] })
            return members.filter(m => {
                const d = new Date(m.dob)
                return !isNaN(d) && d.getUTCMonth() === now.getMonth() && d.getUTCDate() === now.getDate()
            })
        }
        case 'absentees': {
            const missed = Math.min(10, Math.max(1, parseInt(s.audience_value, 10) || 3))
            const { absentees } = await followup.findAbsentees({ missed_count: missed })
            return absentees.map(a => a.member)
        }
        default:
            return db.member.findAll({ attributes, order: [['name', 'ASC']] })
    }
}

async function messageBody(s) {
    if (s.messageTemplateId) {
        const template = await db.message_template.findByPk(s.messageTemplateId)
        if (template) return template.body
    }
    return s.body || ''
}

// Claims a run row; returns null if this occurrence was already claimed
async function claimRun(s, runKey, manual) {
    try {
        return await db.scheduled_message_run.create({ scheduledMessageId: s.id, run_key: runKey, manual })
    } catch (error) {
        if (error instanceof UniqueConstraintError) return null
        throw error
    }
}

// Sends the message for a claimed run and records the outcome. Never throws.
async function processRun(s, run) {
    const errors = new Set()
    const counts = { recipients: 0, sent: 0, failed: 0, skipped: 0 }
    try {
        const body = (await messageBody(s)).trim()
        if (!body) throw new Error('The schedule has no message (its template may have been deleted).')

        const members = await resolveRecipients(s)
        const batch = await createBatch('scheduled', run.manual ? `${s.title} (sent now)` : s.title)
        const result = await sendToMembers(members.map(member => ({ member })), body, { batch })
        counts.recipients = result.recipients
        counts.sent = result.sent
        counts.failed = result.failed
        counts.skipped = result.skipped
        if (result.error) errors.add(result.error)
        run.status = counts.sent === 0 && counts.failed > 0 ? 'failed' : 'done'
    } catch (error) {
        run.status = 'failed'
        errors.add(String((error && error.message) || error))
    }
    Object.assign(run, counts)
    run.error = errors.size ? [...errors].slice(0, 5).join(' · ').slice(0, 500) : null
    run.finished_at = new Date()
    try {
        await run.save()
    } catch (error) {
        console.error('Could not save scheduled message run:', error.message)
    }
    console.log(`Scheduled message "${s.title}" (${run.run_key}): ${counts.recipients} recipients, ` +
        `${counts.sent} sent, ${counts.failed} failed, ${counts.skipped} skipped`)
    return run
}

// "Send now": returns the run straight away and sends in the background
async function runNow(s) {
    const run = await claimRun(s, `manual-${Date.now()}`, true)
    processRun(s, run)
    return run
}

let ticking = false

async function tick() {
    if (ticking) return
    ticking = true
    try {
        const now = new Date()
        // Birthday wishes and event reminders share this timer
        await notifications.tick(now)
        const schedules = await db.scheduled_message.findAll({ where: { enabled: true } })
        for (const s of schedules) {
            const at = dueOccurrence(s, now)
            if (!at) continue
            const key = runKeyOf(at)
            const run = await claimRun(s, key, false)
            // Remember it on the schedule either way so it isn't looked at again
            s.last_run_key = key
            s.last_run_at = now
            if (s.schedule_type === 'once') s.enabled = false
            await s.save()
            if (run) await processRun(s, run)
        }
    } catch (error) {
        console.error('Scheduled messages check failed:', error.message || error)
    } finally {
        ticking = false
    }
}

function start() {
    Promise.resolve(db.ready)
        .then(async () => {
            // Runs left 'running' by a crash or redeploy
            await db.scheduled_message_run.update(
                { status: 'failed', error: 'Interrupted (server restarted while sending)', finished_at: new Date() },
                { where: { status: 'running' } }
            )
            tick()
            setInterval(tick, MINUTE).unref()
        })
        .catch(error => console.error('Scheduled messages failed to start:', error))
}

module.exports = {
    start, tick, runNow, nextRun, dueOccurrence, skipPastOccurrence, describeWhen,
    resolveRecipients, messageBody, parseDays, runKeyOf, atTime, dateFromYmd, localDate
}

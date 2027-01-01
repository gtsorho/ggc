// Missed-services follow-up: SMS members who missed the last N services in a row.
//
// - "Counted" sessions: dated before today, or today and already closed.
// - A member is flagged when they have no attendance in all of the N most
//   recent counted sessions and had joined by the oldest of them.
// - One SMS per absence streak: once an alert was 'sent' after the member's
//   last attendance, they aren't messaged again until they attend and then
//   miss N services again. 'failed' alerts are retried on the next run.
const { Op } = require('sequelize')
const db = require('../models')
const { renderTemplate } = require('./messageTemplate')
const { sendToMembers, createBatch } = require('./bulkSms')

const HOUR = 60 * 60 * 1000
let running = false

function localDate(d) {
    const date = d instanceof Date ? d : new Date(d)
    const pad = n => String(n).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// Date joined (set by staff), else the day the profile was created
function joinedOn(m) {
    if (m.date_joined) return String(m.date_joined).slice(0, 10)
    return m.createdAt ? localDate(m.createdAt) : null
}

function httpError(message, status = 400) {
    return Object.assign(new Error(message), { status, expose: true })
}

// The single settings row (created if it's missing)
async function getConfig() {
    let config = await db.followup_config.findOne({ order: [['id', 'ASC']] })
    if (!config) config = await db.followup_config.create({ enabled: false, missed_count: 3 })
    return config
}

function countedWhere() {
    const today = localDate(new Date())
    return {
        [Op.or]: [
            { date: { [Op.lt]: today } },
            { date: today, is_open: false }
        ]
    }
}

// Most recent `limit` counted sessions, newest first
async function countedSessions(limit) {
    return db.attendance_session.findAll({
        where: countedWhere(),
        order: [['date', 'DESC'], ['id', 'DESC']],
        limit
    })
}

// Returns { sessions, absentees: [{ member, lastSeen, lastAttended, alreadyAlerted }] }
async function findAbsentees(config) {
    const n = Number(config.missed_count) || 3
    const sessions = await countedSessions(n)
    if (sessions.length < n) return { sessions, absentees: [] }

    const sessionIds = sessions.map(s => s.id)
    const oldestDate = sessions[sessions.length - 1].date

    const present = await db.attendance.findAll({
        where: { attendanceSessionId: { [Op.in]: sessionIds } },
        attributes: ['memberId'],
        raw: true
    })
    const presentIds = new Set(present.map(r => r.memberId))

    const members = await db.member.findAll({ order: [['name', 'ASC']] })
    const candidates = members.filter(m =>
        !presentIds.has(m.id) && joinedOn(m) && joinedOn(m) <= oldestDate
    )
    if (!candidates.length) return { sessions, absentees: [] }

    const ids = candidates.map(m => m.id)

    // Latest attendance per member (record time + the session's date)
    const history = await db.attendance.findAll({
        where: { memberId: { [Op.in]: ids } },
        attributes: ['memberId', 'createdAt'],
        include: [{ model: db.attendance_session, attributes: ['date'] }]
    })
    const lastBy = {}
    for (const a of history) {
        const cur = lastBy[a.memberId]
        if (!cur || a.createdAt > cur.createdAt) {
            lastBy[a.memberId] = { createdAt: a.createdAt, date: a.attendance_session ? a.attendance_session.date : null }
        }
    }

    // Latest successful alert per member
    const alerts = await db.absence_alert.findAll({
        where: { memberId: { [Op.in]: ids }, status: 'sent' },
        attributes: ['memberId', 'createdAt'],
        raw: true
    })
    const lastAlertBy = {}
    for (const a of alerts) {
        const t = new Date(a.createdAt)
        if (!lastAlertBy[a.memberId] || t > lastAlertBy[a.memberId]) lastAlertBy[a.memberId] = t
    }

    const absentees = candidates.map(member => {
        const last = lastBy[member.id]
        const lastSeen = new Date(last ? last.createdAt : member.createdAt)
        const alertAt = lastAlertBy[member.id]
        return {
            member,
            lastSeen,
            lastAttended: last ? last.date : null,
            alreadyAlerted: Boolean(alertAt && alertAt > lastSeen)
        }
    })
    return { sessions, absentees }
}

// send=false only computes the summary. force=true runs even when disabled
// (manual "Send now"). Throws (expose) when no template is chosen or a run
// is already in progress.
async function runFollowup({ send = true, force = false } = {}) {
    if (running) throw httpError('A follow-up run is already in progress. Try again in a minute.', 409)
    running = true
    try {
        const config = await getConfig()
        if (!force && !config.enabled) {
            return { disabled: true, counted: 0, flagged: 0, alreadyAlerted: 0, sent: 0, failed: 0, skipped: 0 }
        }

        let template = null
        if (send) {
            template = config.messageTemplateId ? await db.message_template.findByPk(config.messageTemplateId) : null
            if (!template) throw httpError('Choose a message template for the follow-up first.')
        }

        const { sessions, absentees } = await findAbsentees(config)
        const summary = {
            counted: sessions.length,
            flagged: absentees.length,
            alreadyAlerted: absentees.filter(a => a.alreadyAlerted).length,
            sent: 0,
            failed: 0,
            skipped: 0
        }
        if (!send) return summary

        const n = Number(config.missed_count) || 3
        const latestSessionId = sessions.length ? sessions[0].id : null
        let batch = null
        for (const { member, alreadyAlerted } of absentees) {
            if (alreadyAlerted) continue
            const record = { memberId: member.id, attendanceSessionId: latestSessionId, missed: n }
            if (!member.phone || !String(member.phone).trim()) {
                await db.absence_alert.create({ ...record, status: 'skipped', error: 'No phone number' })
                summary.skipped++
                continue
            }
            batch = batch || await createBatch('followup', `Missed ${n} services`)
            const result = await sendToMembers([{ member }], template.body, { batch })
            if (result.sent) {
                await db.absence_alert.create({ ...record, status: 'sent' })
                summary.sent++
            } else {
                await db.absence_alert.create({ ...record, status: 'failed', error: String(result.error || 'Not sent').slice(0, 500) })
                summary.failed++
            }
        }

        // Mark the counted sessions (and any older ones) processed so the hourly
        // check stays quiet until a newer session is counted. A session closed
        // while this run was in progress stays pending.
        if (sessions.length) {
            await db.attendance_session.update(
                { followup_processed: true },
                {
                    where: {
                        followup_processed: false,
                        [Op.or]: [
                            { id: { [Op.in]: sessions.map(s => s.id) } },
                            { date: { [Op.lt]: sessions[0].date } }
                        ]
                    }
                }
            )
        }
        config.last_run_at = new Date()
        await config.save()
        return summary
    } finally {
        running = false
    }
}

function logSummary(prefix, s) {
    if (s.disabled) return
    console.log(`${prefix}: ${s.counted} sessions counted, ${s.flagged} absent ` +
        `(${s.alreadyAlerted} already alerted), ${s.sent} sent, ${s.failed} failed, ${s.skipped} skipped`)
}

// Automatic run (after a session is closed, or the hourly check). Never throws.
async function autoRun(reason) {
    try {
        if (running) return
        const config = await getConfig()
        if (!config.enabled) return
        const pending = await db.attendance_session.count({ where: { ...countedWhere(), followup_processed: false } })
        if (!pending) return
        logSummary(`Follow-up (${reason})`, await runFollowup())
    } catch (error) {
        console.error(`Follow-up (${reason}) failed:`, error.message || error)
    }
}

function start() {
    Promise.resolve(db.ready)
        .then(() => {
            autoRun('startup')
            setInterval(() => autoRun('hourly'), HOUR).unref()
        })
        .catch(error => console.error('Follow-up scheduler failed to start:', error))
}

module.exports = { start, runFollowup, findAbsentees, getConfig, autoRun, localDate }

const { Op, fn, col } = require('sequelize')
const db = require('../models')
const followup = require('../utils/followup')

// People-only dashboard for admins and officers: no financial figures.

const isNone = v => !v || String(v).trim().toLowerCase() === 'n/a'

function countBy(members, field) {
    const counts = {}
    let none = 0
    for (const m of members) {
        const v = m[field]
        if (isNone(v)) { none++; continue }
        const key = String(v).trim()
        counts[key] = (counts[key] || 0) + 1
    }
    const list = Object.entries(counts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    return { list, none }
}

// Days until the next birthday (0 = today), or null when dob is missing.
function daysToBirthday(dob, today) {
    if (!dob) return null
    const d = new Date(dob)
    if (isNaN(d)) return null
    let next = new Date(today.getFullYear(), d.getMonth(), d.getDate())
    if (next < today) next = new Date(today.getFullYear() + 1, d.getMonth(), d.getDate())
    return Math.round((next - today) / 86400000)
}

// Date joined as a local Date (falls back to when the profile was created)
function joined(m) {
    if (m.date_joined) {
        const [y, mo, d] = String(m.date_joined).slice(0, 10).split('-').map(Number)
        return new Date(y, mo - 1, d)
    }
    return new Date(m.createdAt)
}

module.exports = {
    async summary(req, res) {
        const now = new Date()
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

        const members = await db.member.findAll({
            attributes: ['id', 'name', 'phone', 'dob', 'ministry', 'cell', 'department', 'latitude', 'date_joined', 'createdAt', 'member_type', 'profession'],
            order: [['createdAt', 'DESC']],
            raw: true
        })

        // Attendance at the last 8 services that have taken place (today included)
        const sessions = await db.attendance_session.findAll({
            where: { date: { [Op.lte]: followup.localDate(now) } },
            order: [['date', 'DESC'], ['id', 'DESC']],
            limit: 8,
            raw: true
        })
        const ids = sessions.map(s => s.id)
        const counts = ids.length
            ? await db.attendance.findAll({
                where: { attendanceSessionId: { [Op.in]: ids } },
                attributes: ['attendanceSessionId', [fn('COUNT', col('id')), 'count']],
                group: ['attendanceSessionId'],
                raw: true
            })
            : []
        const countById = Object.fromEntries(counts.map(c => [c.attendanceSessionId, Number(c.count) || 0]))
        const attendance = sessions
            .map(s => ({ id: s.id, title: s.title, date: s.date, is_open: !!s.is_open, count: countById[s.id] || 0 }))
            .reverse() // oldest first for the chart

        // Who has missed the last N services (same rule as the follow-up SMS)
        const config = await followup.getConfig()
        const { sessions: counted, absentees } = await followup.findAbsentees(config)

        const upcomingEvents = await db.event.findAll({
            where: { end_date: { [Op.gte]: now }, completed: { [Op.not]: true } },
            order: [['start_date', 'ASC']],
            limit: 5,
            raw: true
        })

        const birthdays = members
            .map(m => ({ id: m.id, name: m.name, phone: m.phone, dob: m.dob, inDays: daysToBirthday(m.dob, today) }))
            .filter(m => m.inDays !== null && m.inDays <= 14)
            .sort((a, b) => a.inDays - b.inDays || a.name.localeCompare(b.name))
            .slice(0, 10)

        // The Members card leaves out visitors and anyone whose profession is "klintaps"
        const isVisitor = m => m.member_type === 'visitor'
        const isKlintaps = m => String(m.profession || '').trim().toLowerCase() === 'klintaps'
        const visitors = members.filter(isVisitor).length
        const klintaps = members.filter(m => !isVisitor(m) && isKlintaps(m)).length

        res.json({
            members: {
                total: members.length,
                counted: members.length - visitors - klintaps,
                visitors,
                klintaps,
                newThisMonth: members.filter(m => joined(m) >= monthStart).length,
                mapped: members.filter(m => m.latitude !== null && m.latitude !== undefined).length,
                recent: members.slice(0, 5).map(m => ({ id: m.id, name: m.name, ministry: m.ministry, createdAt: m.date_joined || m.createdAt })),
                byMinistry: countBy(members, 'ministry'),
                byCell: countBy(members, 'cell'),
                byDepartment: countBy(members, 'department')
            },
            attendance,
            followup: {
                enabled: !!config.enabled,
                missed_count: config.missed_count,
                countedSessions: counted.length,
                total: absentees.length,
                absentees: absentees.slice(0, 8).map(a => ({
                    id: a.member.id,
                    name: a.member.name,
                    phone: a.member.phone,
                    lastAttended: a.lastAttended,
                    alreadyAlerted: a.alreadyAlerted
                }))
            },
            upcomingEvents: upcomingEvents.map(e => ({
                id: e.id, subject: e.subject, start_date: e.start_date, end_date: e.end_date
            })),
            birthdays
        })
    }
}

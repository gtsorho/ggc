const crypto = require('crypto')
const Joi = require('joi')
const { Op, fn, col } = require('sequelize')
const db = require('../models')
const { getDeviceToken, setDeviceCookie, issueDevice, findDevice } = require('../utils/device')
const { joiPhone } = require('../utils/phone')
const followup = require('../utils/followup')

// ---------- helpers ----------

// "0244123456", "+233 24 412 3456", "233244123456" -> "0244123456"
function normalizePhone(phone) {
    let digits = String(phone || '').replace(/\D/g, '')
    if (digits.startsWith('233') && digits.length === 12) digits = '0' + digits.slice(3)
    if (digits.length === 9) digits = '0' + digits
    return digits
}

function firstName(name) {
    return String(name || '').trim().split(/\s+/)[0]
}

// "Kwame Mensah" -> "Kwame M." so a shared phone can pick the right person
// without revealing full names
function shortName(name) {
    const parts = String(name || '').trim().split(/\s+/)
    return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0]
}

function todayStr() {
    const d = new Date()
    const pad = n => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function newSessionCode() {
    return crypto.randomBytes(6).toString('base64url') // 8 chars
}

// A session accepts check-ins while open on its own date, or during an extra
// window (open_until) staff granted, e.g. to let people check in the day after.
// Outside that a photographed QR code can't be reused.
function isAccepting(session, now = new Date()) {
    if (!session.is_open) return false
    if (session.open_until && new Date(session.open_until) > now) return true
    return session.date === todayStr() && !session.open_until
}

// An extra window that has ended closes the session again
async function closeIfExpired(session, now = new Date()) {
    if (session.is_open && session.open_until && new Date(session.open_until) <= now) {
        session.is_open = false
        session.open_until = null
        await session.save()
    }
    return session
}

async function findOpenSession(code) {
    if (!code) return null
    const session = await db.attendance_session.findOne({ where: { code } })
    if (!session) return null
    await closeIfExpired(session)
    return isAccepting(session) ? session : null
}

const INVALID_SESSION = {
    status: 'invalid_session',
    message: 'This check-in code is not active. Please scan the QR code at the entrance.'
}

async function recordAttendance(memberId, sessionId, method) {
    const [, created] = await db.attendance.findOrCreate({
        where: { memberId, attendanceSessionId: sessionId },
        defaults: { method }
    })
    return { already: !created }
}

async function findMembersByPhone(phone) {
    const normalized = normalizePhone(phone)
    if (normalized.length < 10) return []
    const tail = normalized.slice(-9)
    const candidates = await db.member.findAll({
        where: {
            [Op.or]: [
                { phone: { [Op.like]: `%${tail}%` } },
                { phone_two: { [Op.like]: `%${tail}%` } }
            ]
        }
    })
    return candidates.filter(m =>
        normalizePhone(m.phone) === normalized || normalizePhone(m.phone_two) === normalized
    )
}

const memberSchema = Joi.object({
    name: Joi.string().trim().required(),
    phone: joiPhone().required(),
    phone_two: joiPhone().allow(null, ''),
    dob: Joi.date().required(),
    status: Joi.string().valid('married', 'single', 'child').required(),
    ministry: Joi.string().required(),
    department: Joi.string().required(),
    cell: Joi.string().required(),
    location: Joi.string().trim().required(),
    profession: Joi.string().trim().max(100).required().label('Profession').messages({ 'string.empty': 'Profession is required', 'any.required': 'Profession is required' }),
    emergency_contact_name: Joi.string().trim().max(100).allow(null, ''),
    emergency_contact_phone: joiPhone().allow(null, '').label('Emergency contact phone'),
    latitude: Joi.number().min(-90).max(90).allow(null),
    longitude: Joi.number().min(-180).max(180).allow(null),
    member_type: Joi.string().valid('member', 'visitor').default('visitor')
})

// ---------- public (no login) ----------

module.exports = {
    normalizePhone,

    // Step 1: the device already has a token
    checkin: async (req, res) => {
        try {
            const session = await findOpenSession(req.body.code)
            if (!session) return res.status(404).send(INVALID_SESSION)

            const token = getDeviceToken(req)
            const device = await findDevice(token)
            if (!device || !device.member) return res.send({ status: 'unknown_device' })

            device.last_seen_at = new Date()
            await device.save()
            setDeviceCookie(req, res, token) // refresh cookie expiry

            const { already } = await recordAttendance(device.memberId, session.id, 'device')
            res.send({
                status: 'checked_in',
                already,
                name: firstName(device.member.name),
                session: session.title
            })
        } catch (error) {
            console.error(error)
            res.status(500).send({ message: 'Check-in failed, please try again.' })
        }
    },

    // Step 2a: no token -> existing member identifies by phone number
    link: async (req, res) => {
        try {
            const session = await findOpenSession(req.body.code)
            if (!session) return res.status(404).send(INVALID_SESSION)

            const matches = await findMembersByPhone(req.body.phone)
            if (matches.length === 0) return res.send({ status: 'not_found' })

            let member = matches[0]
            if (matches.length > 1) {
                const chosen = matches.find(m => m.id === Number(req.body.memberId))
                if (!chosen) {
                    return res.send({
                        status: 'choose',
                        options: matches.map(m => ({ id: m.id, name: shortName(m.name) }))
                    })
                }
                member = chosen
            }

            const deviceToken = await issueDevice(req, res, member.id)
            const { already } = await recordAttendance(member.id, session.id, 'phone')
            res.send({
                status: 'checked_in',
                already,
                deviceToken,
                name: firstName(member.name),
                session: session.title
            })
        } catch (error) {
            console.error(error)
            res.status(500).send({ message: 'Check-in failed, please try again.' })
        }
    },

    // Step 2b: no token -> new member creates a profile
    register: async (req, res) => {
        try {
            const session = await findOpenSession(req.body.code)
            if (!session) return res.status(404).send(INVALID_SESSION)

            const { value, error } = memberSchema.validate(req.body.member || {}, { stripUnknown: true })
            if (error) return res.status(400).send({ message: error.details[0].message })

            const existing = await findMembersByPhone(value.phone)
            if (existing.length > 0) {
                return res.status(409).send({
                    status: 'exists',
                    message: 'This phone number is already registered. Use "I\'m already a member" instead.'
                })
            }

            const member = await db.member.create({
                ...value,
                phone_two: value.phone_two || null,
                profession: value.profession,
                emergency_contact_name: value.emergency_contact_name || null,
                emergency_contact_phone: value.emergency_contact_phone || null,
                date_joined: followup.localDate(new Date()),
                // The person picks member or visitor on the form (visitor if not given)
                member_type: value.member_type || 'visitor'
            })
            const deviceToken = await issueDevice(req, res, member.id)
            await recordAttendance(member.id, session.id, 'new_member')
            res.send({
                status: 'checked_in',
                already: false,
                isNew: true,
                deviceToken,
                name: firstName(member.name),
                session: session.title
            })
        } catch (error) {
            console.error(error)
            res.status(500).send({ message: 'Registration failed, please try again.' })
        }
    },

    // ---------- admin (login required) ----------

    getSessions: async (req, res) => {
        const sessions = await db.attendance_session.findAll({ order: [['date', 'DESC'], ['id', 'DESC']] })
        for (const s of sessions) await closeIfExpired(s)
        const counts = await db.attendance.findAll({
            attributes: ['attendanceSessionId', [fn('COUNT', col('id')), 'count']],
            group: ['attendanceSessionId'],
            raw: true
        })
        const countBy = Object.fromEntries(counts.map(c => [c.attendanceSessionId, Number(c.count)]))
        res.send(sessions.map(s => ({
            ...s.toJSON(),
            attendees: countBy[s.id] || 0,
            accepting: isAccepting(s),
            is_today: s.date === todayStr()
        })))
    },

    createSession: async (req, res) => {
        const schema = Joi.object({
            title: Joi.string().trim().required(),
            date: Joi.date().iso().required()
        })
        const { value, error } = schema.validate(req.body, { stripUnknown: true })
        if (error) return res.status(400).send(error.details[0].message)

        const session = await db.attendance_session.create({
            title: value.title,
            date: String(req.body.date).slice(0, 10),
            code: newSessionCode(),
            is_open: true
        })
        res.send(session)
    },

    toggleSession: async (req, res) => {
        const session = await db.attendance_session.findByPk(req.params.id)
        if (!session) return res.status(404).send('session not found')
        session.is_open = !session.is_open
        session.open_until = null // switching on/off by hand ends any extra window
        await session.save()
        res.send(session)
        // Closing a service may complete a missed-services streak: run the
        // follow-up in the background (autoRun checks enabled/pending, never throws)
        if (!session.is_open) followup.autoRun('session closed')
    },

    // Accept check-ins for a few more hours (e.g. a past session), or stop early.
    // Body: { hours: 1–24 } to open until now + hours (or add to a running
    // window with add: true), or { hours: 0 } to stop now.
    extendSession: async (req, res) => {
        const session = await db.attendance_session.findByPk(req.params.id)
        if (!session) return res.status(404).send('session not found')
        const { value, error } = Joi.object({
            hours: Joi.number().min(0).max(24).required(),
            add: Joi.boolean().default(false)
        }).validate(req.body || {})
        if (error) return res.status(400).send('Choose between 1 and 24 hours')

        const now = new Date()
        await closeIfExpired(session, now)
        if (value.hours === 0) {
            const wasOpen = session.is_open
            session.is_open = false
            session.open_until = null
            await session.save()
            res.send({ ...session.toJSON(), accepting: false })
            if (wasOpen) followup.autoRun('session closed')
            return
        }
        const from = value.add && session.open_until && new Date(session.open_until) > now ? new Date(session.open_until) : now
        const until = new Date(from.getTime() + value.hours * 60 * 60 * 1000)
        if (until - now > 24 * 60 * 60 * 1000) return res.status(400).send('A session can be kept open for at most 24 hours from now')
        session.is_open = true
        session.open_until = until
        await session.save()
        res.send({ ...session.toJSON(), accepting: true })
    },

    // New QR code, e.g. if the old one was photographed and shared
    regenerateCode: async (req, res) => {
        const session = await db.attendance_session.findByPk(req.params.id)
        if (!session) return res.status(404).send('session not found')
        session.code = newSessionCode()
        await session.save()
        res.send(session)
    },

    deleteSession: async (req, res) => {
        await db.attendance.destroy({ where: { attendanceSessionId: req.params.id } })
        await db.attendance_session.destroy({ where: { id: req.params.id } })
        res.sendStatus(200)
    },

    getAttendees: async (req, res) => {
        const rows = await db.attendance.findAll({
            where: { attendanceSessionId: req.params.id },
            include: [{ model: db.member, attributes: ['id', 'name', 'phone', 'ministry', 'cell'] }],
            order: [['createdAt', 'ASC']]
        })
        res.send(rows)
    },

    // Admin marks someone present by hand (e.g. no phone)
    markManually: async (req, res) => {
        const session = await db.attendance_session.findByPk(req.params.id)
        if (!session) return res.status(404).send('session not found')
        const member = await db.member.findByPk(req.body.memberId)
        if (!member) return res.status(404).send('member not found')
        const { already } = await recordAttendance(member.id, session.id, 'manual')
        res.send({ already })
    },

    removeAttendee: async (req, res) => {
        await db.attendance.destroy({ where: { id: req.params.attendanceId } })
        res.sendStatus(200)
    },

    // ---------- manual roster (no QR code) ----------

    // Every member with whether they're present in this session
    getRoster: async (req, res) => {
        const session = await db.attendance_session.findByPk(req.params.id)
        if (!session) return res.status(404).send('session not found')
        const [members, rows] = await Promise.all([
            db.member.findAll({ attributes: ['id', 'name', 'phone', 'ministry', 'cell'], order: [['name', 'ASC']] }),
            db.attendance.findAll({ where: { attendanceSessionId: session.id }, attributes: ['id', 'memberId', 'method'], raw: true })
        ])
        const byMember = Object.fromEntries(rows.map(r => [r.memberId, r]))
        res.send(members.map(m => {
            const a = byMember[m.id]
            return {
                id: m.id, name: m.name, phone: m.phone, ministry: m.ministry, cell: m.cell,
                present: Boolean(a), method: a ? a.method : null, attendanceId: a ? a.id : null
            }
        }))
    },

    // Mark several members present / absent. Allowed for any session (after the fact too).
    setRoster: async (req, res) => {
        const schema = Joi.object({
            memberIds: Joi.array().items(Joi.number().integer().positive()).min(1).max(5000).required(),
            present: Joi.boolean().required()
        })
        const { value, error } = schema.validate(req.body, { stripUnknown: true })
        if (error) return res.status(400).send(error.details[0].message)

        const session = await db.attendance_session.findByPk(req.params.id)
        if (!session) return res.status(404).send('session not found')
        const ids = [...new Set(value.memberIds)]

        let changed = 0
        if (value.present) {
            const members = await db.member.findAll({ where: { id: { [Op.in]: ids } }, attributes: ['id'], raw: true })
            for (const m of members) {
                const { already } = await recordAttendance(m.id, session.id, 'manual')
                if (!already) changed++
            }
        } else {
            changed = await db.attendance.destroy({ where: { attendanceSessionId: session.id, memberId: { [Op.in]: ids } } })
        }
        res.send({ changed })
    },

    // ---------- missed-services follow-up ----------

    getFollowup: async (req, res) => {
        res.send(followupJson(await followup.getConfig()))
    },

    saveFollowup: async (req, res) => {
        const range = 'Number of services must be a whole number from 1 to 10'
        const schema = Joi.object({
            enabled: Joi.boolean().required(),
            missed_count: Joi.number().integer().min(1).max(10).required()
                .messages({ 'number.base': range, 'number.integer': range, 'number.min': range, 'number.max': range }),
            messageTemplateId: Joi.number().integer().positive().allow(null).default(null)
        })
        const { value, error } = schema.validate(req.body, { stripUnknown: true })
        if (error) return res.status(400).send(error.details[0].message)

        if (value.messageTemplateId != null) {
            const template = await db.message_template.findByPk(value.messageTemplateId)
            if (!template) return res.status(400).send('That message template no longer exists')
        }
        if (value.enabled && value.messageTemplateId == null) {
            return res.status(400).send('Choose a message template before enabling')
        }

        const c = await followup.getConfig()
        c.enabled = value.enabled
        c.missed_count = value.missed_count
        c.messageTemplateId = value.messageTemplateId
        await c.save()
        res.send(followupJson(c))
    },

    // Who would be messaged right now (nothing is sent)
    previewFollowup: async (req, res) => {
        const { sessions, absentees } = await followup.findAbsentees(await followup.getConfig())
        res.send({
            counted: sessions.map(s => ({ id: s.id, title: s.title, date: s.date })),
            absentees: absentees.map(a => ({
                id: a.member.id,
                name: a.member.name,
                phone: a.member.phone,
                ministry: a.member.ministry,
                lastAttended: a.lastAttended,
                alreadyAlerted: a.alreadyAlerted
            }))
        })
    },

    // Manual "Send now": runs even when automatic sending is disabled
    runFollowup: async (req, res) => {
        res.send(await followup.runFollowup({ send: true, force: true }))
    },

    followupHistory: async (req, res) => {
        const rows = await db.absence_alert.findAll({
            include: [
                { model: db.member, attributes: ['id', 'name', 'phone'] },
                { model: db.attendance_session, attributes: ['id', 'title', 'date'] }
            ],
            order: [['createdAt', 'DESC'], ['id', 'DESC']],
            limit: 50
        })
        res.send(rows.map(r => ({
            id: r.id,
            status: r.status,
            error: r.error,
            missed: r.missed,
            createdAt: r.createdAt,
            member: r.member ? { id: r.member.id, name: r.member.name, phone: r.member.phone } : null,
            session: r.attendance_session
                ? { id: r.attendance_session.id, title: r.attendance_session.title, date: r.attendance_session.date }
                : null
        })))
    },
}

function followupJson(c) {
    return { enabled: c.enabled, missed_count: c.missed_count, messageTemplateId: c.messageTemplateId, last_run_at: c.last_run_at }
}

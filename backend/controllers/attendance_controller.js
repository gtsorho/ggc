const crypto = require('crypto')
const Joi = require('joi')
const { Op, fn, col } = require('sequelize')
const db = require('../models')
const { getDeviceToken, setDeviceCookie, issueDevice, findDevice } = require('../utils/device')
const { joiPhone } = require('../utils/phone')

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

// A session accepts check-ins only while open and only on its own date,
// so a photographed QR code can't be reused later.
async function findOpenSession(code) {
    if (!code) return null
    const session = await db.attendance_session.findOne({ where: { code } })
    if (!session || !session.is_open || session.date !== todayStr()) return null
    return session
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
    profession: Joi.string().allow(null, ''),
    latitude: Joi.number().min(-90).max(90).allow(null),
    longitude: Joi.number().min(-180).max(180).allow(null)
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
                profession: value.profession || null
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
        const counts = await db.attendance.findAll({
            attributes: ['attendanceSessionId', [fn('COUNT', col('id')), 'count']],
            group: ['attendanceSessionId'],
            raw: true
        })
        const countBy = Object.fromEntries(counts.map(c => [c.attendanceSessionId, Number(c.count)]))
        res.send(sessions.map(s => ({
            ...s.toJSON(),
            attendees: countBy[s.id] || 0,
            accepting: s.is_open && s.date === todayStr()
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
        await session.save()
        res.send(session)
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
}

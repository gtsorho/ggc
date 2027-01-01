const crypto = require('crypto')
const Joi = require('joi')
const { Op, fn, col } = require('sequelize')
const db = require('../models')
const { sendToMembers, sendTexts, createBatch } = require('../utils/bulkSms')
const { unknownVariables } = require('../utils/messageTemplate')
const { callbackToken, callbackUrl } = require('../utils/sms')

// Sending to selected members, and the delivery history of every SMS.

function fail(message, status = 400) {
    return Object.assign(new Error(message), { status, expose: true })
}

// Tithe receipts contain giving amounts: admins only
const isAdmin = req => req.auth && req.auth.role === 'admin'
const hiddenSources = req => (isAdmin(req) ? [] : ['tithe'])

async function countsFor(batchIds) {
    if (!batchIds.length) return {}
    const rows = await db.sms_message.findAll({
        where: { smsBatchId: { [Op.in]: batchIds } },
        attributes: ['smsBatchId', 'status', [fn('COUNT', col('id')), 'n']],
        group: ['smsBatchId', 'status'],
        raw: true
    })
    const out = {}
    for (const r of rows) {
        const c = out[r.smsBatchId] || (out[r.smsBatchId] = { total: 0, pending: 0, sent: 0, delivered: 0, failed: 0, skipped: 0 })
        c[r.status] = Number(r.n) || 0
        c.total += Number(r.n) || 0
    }
    return out
}

const EMPTY_COUNTS = { total: 0, pending: 0, sent: 0, delivered: 0, failed: 0, skipped: 0 }

async function findBatch(req) {
    const batch = await db.sms_batch.findByPk(req.params.id)
    if (!batch || hiddenSources(req).includes(batch.source)) throw fail('Not found', 404)
    return batch
}

// Arkesel's status word -> our status
function mapStatus(raw) {
    const s = String(raw || '').trim().toUpperCase()
    if (['DELIVERED', 'DELIVRD', 'DELIVERY_SUCCESS'].includes(s)) return 'delivered'
    if (['FAILED', 'UNDELIVERED', 'UNDELIV', 'REJECTED', 'REJECTD', 'EXPIRED', 'BLACKLISTED', 'ERROR', 'DELIVERY_FAILED'].includes(s)) return 'failed'
    return 'sent'
}

function sameToken(a, b) {
    const x = Buffer.from(String(a || ''))
    const y = Buffer.from(String(b || ''))
    return x.length === y.length && crypto.timingSafeEqual(x, y)
}

module.exports = {
    // Send Message panel: one personalised SMS per selected member, as one batch.
    // Answers straight away; sending continues in the background.
    async send(req, res) {
        const { value, error } = Joi.object({
            memberIds: Joi.array().items(Joi.number().integer().positive()).min(1).max(5000).required(),
            body: Joi.string().trim().min(1).max(612).required(),
            label: Joi.string().trim().max(150).allow('', null)
        }).validate(req.body || {})
        if (error) throw fail(error.details[0].path[0] === 'body' ? 'Write a message first' : 'Choose who to send to')
        const unknown = unknownVariables(value.body)
        if (unknown.length) throw fail(`Unknown variable(s): ${unknown.join(', ')}`)

        const members = await db.member.findAll({ where: { id: { [Op.in]: value.memberIds } }, order: [['name', 'ASC']] })
        if (!members.length) throw fail('Those members no longer exist')
        const label = value.label || value.body.replace(/\s+/g, ' ').slice(0, 60) + (value.body.length > 60 ? '…' : '')
        const batch = await createBatch('manual', label, req.auth && req.auth.username)
        res.status(202).send({ batchId: batch.id, total: members.length })

        sendToMembers(members.map(member => ({ member })), value.body, { batch })
            .then(r => console.log(`SMS batch ${batch.id}: ${r.sent} sent, ${r.failed} failed, ${r.skipped} skipped`))
            .catch(e => console.error(`SMS batch ${batch.id} failed:`, e.message))
    },

    async batches(req, res) {
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30))
        const offset = Math.max(0, parseInt(req.query.offset, 10) || 0)
        const where = {}
        const hidden = hiddenSources(req)
        if (req.query.source) {
            if (hidden.includes(req.query.source)) return res.send({ batches: [], total: 0 })
            where.source = req.query.source
        } else if (hidden.length) {
            where.source = { [Op.notIn]: hidden }
        }
        const { rows, count } = await db.sms_batch.findAndCountAll({ where, order: [['createdAt', 'DESC']], limit, offset })
        const counts = await countsFor(rows.map(b => b.id))
        res.send({
            total: count,
            deliveryReports: !!callbackUrl(),
            batches: rows.map(b => ({ ...b.toJSON(), counts: counts[b.id] || { ...EMPTY_COUNTS } }))
        })
    },

    async batch(req, res) {
        const batch = await findBatch(req)
        const where = { smsBatchId: batch.id }
        if (req.query.status) where.status = req.query.status
        const messages = await db.sms_message.findAll({ where, order: [['name', 'ASC'], ['id', 'ASC']] })
        const counts = (await countsFor([batch.id]))[batch.id] || { ...EMPTY_COUNTS }
        res.send({ batch, counts, messages })
    },

    // Send the failed messages of a batch again, as a new batch
    async retry(req, res) {
        const batch = await findBatch(req)
        const failed = await db.sms_message.findAll({ where: { smsBatchId: batch.id, status: 'failed' } })
        if (!failed.length) throw fail('There are no failed messages to send again')
        const retryBatch = await createBatch('retry', `Retry: ${batch.label || batch.source}`, req.auth && req.auth.username)
        res.status(202).send({ batchId: retryBatch.id, total: failed.length })
        sendTexts(failed.map(m => ({ memberId: m.memberId, name: m.name, phone: m.phone, text: m.text })), { batch: retryBatch })
            .catch(e => console.error(`SMS retry ${retryBatch.id} failed:`, e.message))
    },

    // Recent messages to one member (member preview)
    async forMember(req, res) {
        const hidden = hiddenSources(req)
        const messages = await db.sms_message.findAll({
            where: { memberId: req.params.id },
            include: [{ model: db.sms_batch, attributes: ['id', 'source', 'label'], where: hidden.length ? { source: { [Op.notIn]: hidden } } : undefined }],
            order: [['createdAt', 'DESC']],
            limit: 20
        })
        res.send(messages)
    },

    // Delivery report from Arkesel: ?sms_id=…&status=… (GET) or the same fields in a POST body
    async callback(req, res) {
        if (!sameToken(req.params.token, callbackToken())) return res.sendStatus(404)
        const data = { ...(req.body || {}), ...(req.query || {}) }
        const id = data.sms_id || data.id || data.message_id || data.smsId
        const raw = data.status || data.delivery_status || data.state
        if (!id || !raw) return res.sendStatus(200) // nothing to do, but don't make them retry
        const status = mapStatus(raw)
        const rows = await db.sms_message.findAll({ where: { provider_id: String(id) } })
        for (const row of rows) {
            if (row.status === 'delivered' && status !== 'delivered') continue // never downgrade
            const changes = { provider_status: String(raw).slice(0, 40), status_at: new Date() }
            if (row.status !== 'skipped') changes.status = status
            if (status === 'failed' && !row.error) changes.error = `Not delivered (${String(raw).slice(0, 40)})`
            await row.update(changes)
        }
        res.sendStatus(200)
    }
}

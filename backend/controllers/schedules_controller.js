const Joi = require('joi')
const db = require('../models')
const scheduler = require('../utils/scheduler')
const { renderTemplate, unknownVariables } = require('../utils/messageTemplate')
const { toInternational, isValidNumber } = require('../utils/sms')

// Scheduled SMS (admins and officers)

function fail(message, status = 400) {
    return Object.assign(new Error(message), { status, expose: true })
}

const GROUP_AUDIENCES = ['ministry', 'cell', 'department']

const schema = Joi.object({
    title: Joi.string().trim().min(1).max(100).required().label('Title'),
    enabled: Joi.boolean().default(true),
    messageTemplateId: Joi.number().integer().positive().allow(null).default(null),
    body: Joi.string().trim().max(612).allow('', null).default(null).label('Message'),
    audience: Joi.string().valid('all', 'members', 'visitors', 'ministry', 'cell', 'department', 'birthdays', 'absentees', 'attendees_today').required(),
    audience_value: Joi.alternatives(Joi.string().trim().max(100), Joi.number()).allow('', null).default(null),
    schedule_type: Joi.string().valid('weekly', 'once').required(),
    days: Joi.array().items(Joi.number().integer().min(0).max(6)).unique().default([]),
    run_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).allow('', null).default(null)
        .messages({ 'string.pattern.base': 'Choose a valid date' }),
    time: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/).required()
        .messages({ 'string.pattern.base': 'Choose a valid time' })
}).unknown(true)

// Validates the form and returns the values to store
async function clean(input, { forPreview = false } = {}) {
    const { value, error } = schema.validate(input || {}, { abortEarly: true })
    if (error) throw fail(error.details[0].message.replace(/"/g, ''))

    const out = {
        title: value.title,
        enabled: value.enabled,
        audience: value.audience,
        schedule_type: value.schedule_type,
        time: value.time,
        messageTemplateId: value.messageTemplateId || null,
        body: value.messageTemplateId ? null : (value.body || null),
        audience_value: null,
        days: null,
        run_date: null
    }

    // Message: a template, or custom text without unknown variables
    if (out.messageTemplateId) {
        if (!(await db.message_template.findByPk(out.messageTemplateId))) throw fail('That template no longer exists')
    } else if (!out.body) {
        throw fail('Choose a template or write a message')
    } else {
        const unknown = unknownVariables(out.body)
        if (unknown.length) throw fail(`Unknown variable(s): ${unknown.join(', ')}`)
    }

    // Audience
    if (GROUP_AUDIENCES.includes(out.audience)) {
        const name = String(value.audience_value || '').trim()
        if (!name) throw fail(`Choose a ${out.audience}`)
        const group = await db.group.findOne({ where: { type: out.audience, name } })
        if (!group) throw fail(`There is no ${out.audience} called "${name}"`)
        out.audience_value = group.name
    } else if (out.audience === 'attendees_today') {
        const who = String(value.audience_value || 'all')
        if (!['all', 'member', 'visitor'].includes(who)) throw fail('Choose everyone, members or visitors')
        out.audience_value = who
    } else if (out.audience === 'absentees') {
        const n = Number(value.audience_value)
        if (!Number.isInteger(n) || n < 1 || n > 10) throw fail('Number of missed services must be between 1 and 10')
        out.audience_value = String(n)
    }

    // When
    if (out.schedule_type === 'weekly') {
        if (!value.days.length) throw fail('Choose at least one day')
        out.days = [...value.days].sort().join(',')
    } else {
        if (!value.run_date) throw fail('Choose the date to send')
        out.run_date = value.run_date
        const at = scheduler.atTime(scheduler.dateFromYmd(value.run_date), value.time)
        if (!forPreview && out.enabled && at <= new Date()) throw fail('That date and time has already passed')
    }
    return out
}

async function recipientSummary(s) {
    const members = await scheduler.resolveRecipients(s)
    const reachable = members.filter(m => m.phone && isValidNumber(toInternational(m.phone)))
    return { members, total: members.length, reachable: reachable.length }
}

async function present(s, { withCount = true } = {}) {
    const json = s.toJSON()
    const lastRun = await db.scheduled_message_run.findOne({
        where: { scheduledMessageId: s.id },
        order: [['createdAt', 'DESC']]
    })
    const template = s.messageTemplateId ? await db.message_template.findByPk(s.messageTemplateId, { attributes: ['id', 'title'] }) : null
    const next = scheduler.nextRun(s)
    let recipients = null
    if (withCount) {
        const { total, reachable } = await recipientSummary(s)
        recipients = { total, reachable }
    }
    return {
        ...json,
        days: scheduler.parseDays(s.days),
        when: scheduler.describeWhen(s),
        nextRun: next ? next.toISOString() : null,
        template: template ? { id: template.id, title: template.title } : null,
        lastRun,
        recipients
    }
}

async function findOr404(id) {
    const s = await db.scheduled_message.findByPk(id)
    if (!s) throw fail('Scheduled message not found', 404)
    return s
}

module.exports = {
    async list(req, res) {
        const schedules = await db.scheduled_message.findAll({ order: [['enabled', 'DESC'], ['title', 'ASC']] })
        res.send(await Promise.all(schedules.map(s => present(s))))
    },

    // Who would receive it and what the first message looks like (form not saved)
    async preview(req, res) {
        const values = await clean(req.body, { forPreview: true })
        const draft = db.scheduled_message.build({ ...values, enabled: true })
        if (values.schedule_type === 'once' || values.days) scheduler.skipPastOccurrence(draft)
        const { members, total, reachable } = await recipientSummary(draft)
        const body = await scheduler.messageBody(draft)
        const next = scheduler.nextRun(draft)
        res.send({
            total,
            reachable,
            names: members.slice(0, 12).map(m => m.name),
            sample: members.length ? { name: members[0].name, text: renderTemplate(body, members[0]) } : null,
            when: scheduler.describeWhen(draft),
            nextRun: next ? next.toISOString() : null
        })
    },

    async create(req, res) {
        const values = await clean(req.body)
        const s = db.scheduled_message.build({ ...values, created_by: req.auth && req.auth.username })
        scheduler.skipPastOccurrence(s)
        await s.save()
        res.send(await present(s))
    },

    async update(req, res) {
        const s = await findOr404(req.params.id)
        const values = await clean(req.body)
        const timingChanged = ['schedule_type', 'days', 'run_date', 'time'].some(k => String(s[k] ?? '') !== String(values[k] ?? ''))
        const enabling = values.enabled && !s.enabled
        s.set(values)
        if (timingChanged || enabling) scheduler.skipPastOccurrence(s)
        await s.save()
        res.send(await present(s))
    },

    async toggle(req, res) {
        const s = await findOr404(req.params.id)
        const enabled = req.body && (req.body.enabled === true || req.body.enabled === 'true')
        if (enabled && !s.enabled) {
            if (s.schedule_type === 'once') {
                const at = scheduler.atTime(scheduler.dateFromYmd(s.run_date), s.time)
                if (at <= new Date()) throw fail('That date and time has already passed. Edit the schedule to pick a new one.')
            }
            scheduler.skipPastOccurrence(s)
        }
        s.enabled = enabled
        await s.save()
        res.send(await present(s))
    },

    async delete(req, res) {
        const s = await findOr404(req.params.id)
        await s.destroy()
        res.send({ id: s.id })
    },

    // "Send now": starts sending in the background and returns the run
    async runNow(req, res) {
        const s = await findOr404(req.params.id)
        const busy = await db.scheduled_message_run.count({ where: { scheduledMessageId: s.id, status: 'running' } })
        if (busy) throw fail('This message is already being sent. Check the history in a minute.', 409)
        const run = await scheduler.runNow(s)
        res.status(202).send(run)
    },

    async runs(req, res) {
        const s = await findOr404(req.params.id)
        const runs = await db.scheduled_message_run.findAll({
            where: { scheduledMessageId: s.id },
            order: [['createdAt', 'DESC']],
            limit: 30
        })
        res.send(runs)
    }
}

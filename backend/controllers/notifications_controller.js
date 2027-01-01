const Joi = require('joi')
const { Op } = require('sequelize')
const db = require('../models')
const notifications = require('../utils/notifications')
const { unknownVariables } = require('../utils/messageTemplate')

// Settings → Notifications (admin only)

function fail(message, status = 400) {
    return Object.assign(new Error(message), { status, expose: true })
}

const schema = Joi.object({
    tithe_enabled: Joi.boolean().required(),
    tithe_template: Joi.string().trim().max(612).allow('', null),
    birthday_enabled: Joi.boolean().required(),
    birthday_time: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/).required()
        .messages({ 'string.pattern.base': 'Choose a valid time for birthday messages' }),
    birthday_template: Joi.string().trim().max(612).allow('', null),
    event_enabled: Joi.boolean().required(),
    event_lead_minutes: Joi.number().integer().min(15).max(10080).required()
        .messages({ 'number.min': 'Reminders must go out at least 15 minutes before', 'number.max': 'Reminders can go out at most 7 days before' }),
    event_template: Joi.string().trim().max(612).allow('', null)
}).unknown(true)

const LABELS = { tithe: 'tithe receipt', birthday: 'birthday', event: 'event reminder' }

async function status(settings) {
    const now = new Date()
    const birthdays = await notifications.todaysBirthdays(now)
    const nextBirthdays = await notifications.upcomingBirthdays(now, 7)
    const sendAt = notifications.birthdayTimeToday(settings, now)
    const birthdaysDone = settings.birthday_last_date === notifications.localDate(now)

    const upcoming = await db.event.findAll({
        where: { start_date: { [Op.gt]: now }, completed: { [Op.not]: true }, recurring: { [Op.not]: true } },
        order: [['start_date', 'ASC']],
        limit: 5
    })
    const lead = Number(settings.event_lead_minutes) || 1440
    const logs = await db.notification_log.findAll({ order: [['createdAt', 'DESC']], limit: 20 })
    const unmerged = await db.tithe.count({ where: { merged: false } })

    return {
        settings,
        variables: notifications.EXTRA_VARIABLES,
        birthdays: {
            today: birthdays.map(m => m.name),
            // when today's go out, or null if already sent / time passed
            sendsAt: !birthdaysDone && sendAt > now ? sendAt : null,
            sentToday: birthdaysDone,
            upcoming: nextBirthdays
        },
        events: upcoming.map(e => ({
            id: e.id,
            subject: e.subject,
            start_date: e.start_date,
            reminder_sent_at: e.reminder_sent_at,
            remindAt: new Date(new Date(e.start_date).getTime() - lead * 60000)
        })),
        tithes: { unmerged },
        logs
    }
}

module.exports = {
    async get(req, res) {
        res.send(await status(await notifications.getSettings()))
    },

    async save(req, res) {
        const { value, error } = schema.validate(req.body || {})
        if (error) throw fail(error.details[0].message.replace(/"/g, ''))

        for (const kind of ['tithe', 'birthday', 'event']) {
            const body = value[`${kind}_template`] || ''
            if (value[`${kind}_enabled`] && !body.trim()) throw fail(`Write the ${LABELS[kind]} message before switching it on`)
            const unknown = unknownVariables(body, notifications.EXTRA_VARIABLES[kind])
            if (unknown.length) throw fail(`Unknown variable(s) in the ${LABELS[kind]} message: ${unknown.join(', ')}`)
        }

        const settings = await notifications.getSettings()
        const now = new Date()
        // Switched on (or time moved) after today's send time: start tomorrow
        // rather than messaging everyone straight away
        const birthdayChanged = value.birthday_enabled && (!settings.birthday_enabled || settings.birthday_time !== value.birthday_time)
        settings.set({
            tithe_enabled: value.tithe_enabled,
            tithe_template: value.tithe_template || null,
            birthday_enabled: value.birthday_enabled,
            birthday_time: value.birthday_time,
            birthday_template: value.birthday_template || null,
            event_enabled: value.event_enabled,
            event_lead_minutes: value.event_lead_minutes,
            event_template: value.event_template || null
        })
        if (birthdayChanged && notifications.birthdayTimeToday(settings, now) <= now) {
            settings.birthday_last_date = notifications.localDate(now)
        }
        await settings.save()
        res.send(await status(settings))
    }
}

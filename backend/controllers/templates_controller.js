const db = require('../models')
const { Op, fn, col, where } = require('sequelize')
const { unknownVariables } = require('../utils/messageTemplate')

const MAX_TITLE = 100
const MAX_BODY = 612 // 4 SMS parts

function fail(status, message) {
    return Object.assign(new Error(message), { status, expose: true })
}

const ATTRS = ['id', 'title', 'body', 'updatedAt']

// Validates { title, body } and returns the cleaned values. excludeId skips the
// template being edited in the duplicate-title check.
async function validate(input, excludeId) {
    const title = String((input && input.title) || '').trim()
    const body = String((input && input.body) || '').trim()

    if (!title) throw fail(400, 'Please enter a title.')
    if (title.length > MAX_TITLE) throw fail(400, `Title must be at most ${MAX_TITLE} characters.`)
    if (!body) throw fail(400, 'Please enter the message text.')
    if (body.length > MAX_BODY) throw fail(400, `Message must be at most ${MAX_BODY} characters.`)

    const unknown = unknownVariables(body)
    if (unknown.length) throw fail(400, `Unknown variable(s): ${unknown.join(', ')}`)

    const conditions = [where(fn('LOWER', col('title')), title.toLowerCase())]
    if (excludeId != null) conditions.push({ id: { [Op.ne]: excludeId } })
    const existing = await db.message_template.findOne({ where: { [Op.and]: conditions }, attributes: ['id'] })
    if (existing) throw fail(400, `A template called "${title}" already exists.`)

    return { title, body }
}

async function findOr404(id) {
    const template = await db.message_template.findByPk(id)
    if (!template) throw fail(404, 'Template not found.')
    return template
}

module.exports = {
    list: async (req, res) => {
        const templates = await db.message_template.findAll({ attributes: ATTRS, order: [['title', 'ASC']] })
        res.send(templates)
    },

    create: async (req, res) => {
        const values = await validate(req.body)
        const template = await db.message_template.create(values)
        res.send({ id: template.id, title: template.title, body: template.body, updatedAt: template.updatedAt })
    },

    update: async (req, res) => {
        const template = await findOr404(req.params.id)
        const values = await validate(req.body, template.id)
        await template.update(values)
        res.send({ id: template.id, title: template.title, body: template.body, updatedAt: template.updatedAt })
    },

    delete: async (req, res) => {
        const template = await findOr404(req.params.id)
        const inUse = await db.followup_config.count({ where: { messageTemplateId: template.id } })
        if (inUse) throw fail(409, 'This template is used by the missed-services follow-up. Choose a different template there first.')
        const schedules = await db.scheduled_message.findAll({ where: { messageTemplateId: template.id }, attributes: ['title'] })
        if (schedules.length) {
            const names = schedules.map(s => `"${s.title}"`).join(', ')
            throw fail(409, `This template is used by scheduled message${schedules.length > 1 ? 's' : ''} ${names}. Change ${schedules.length > 1 ? 'them' : 'it'} first.`)
        }
        await template.destroy()
        res.send({ id: template.id })
    },
}

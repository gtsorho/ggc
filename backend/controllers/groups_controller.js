const db = require('../models')
const { Sequelize } = require('sequelize')

// Departments, ministries and cells. Members store the group *name* in
// member.department / member.ministry / member.cell, so renames and deletes
// also update members. 'N/A' means "none" (department and cell only).

const TYPES = ['department', 'ministry', 'cell']
const LABELS = { department: 'department', ministry: 'ministry', cell: 'cell' }

function fail(message, status = 400) {
    return Object.assign(new Error(message), { status, expose: true })
}

function checkType(type) {
    if (!TYPES.includes(type)) throw fail('Type must be department, ministry or cell')
    return type
}

const isNA = name => String(name || '').trim().toLowerCase() === 'n/a'
const sameName = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase()
const byName = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })

function cleanName(raw) {
    const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : ''
    if (!name) throw fail('Please enter a name')
    if (name.length > 100) throw fail('The name must be 100 characters or fewer')
    if (isNA(name)) throw fail("'N/A' is reserved for \"none\" and can't be used as a name")
    return name
}

async function assertUnique(type, name, exceptId) {
    const existing = await db.group.findAll({ where: { type }, attributes: ['id', 'name'] })
    if (existing.some(g => g.id !== exceptId && sameName(g.name, name))) {
        throw fail(`A ${LABELS[type]} named '${name}' already exists`, 409)
    }
}

async function findGroup(id) {
    const group = await db.group.findByPk(id)
    if (!group) throw fail('That group no longer exists', 404)
    return group
}

module.exports = {
    // Public: used by the sign-up and check-in pages
    list: async (req, res) => {
        const groups = await db.group.findAll({ attributes: ['type', 'name'], raw: true })
        const out = { department: [], ministry: [], cell: [] }
        for (const g of groups) if (out[g.type]) out[g.type].push(g.name)
        for (const t of TYPES) out[t].sort(byName)
        res.send(out)
    },

    // Groups with how many members use each one
    manage: async (req, res) => {
        const groups = await db.group.findAll({ attributes: ['id', 'type', 'name'], raw: true })
        const counts = {}
        for (const type of TYPES) {
            const rows = await db.member.findAll({
                attributes: [type, [Sequelize.fn('COUNT', Sequelize.col('id')), 'n']],
                group: [type],
                raw: true
            })
            counts[type] = {}
            for (const r of rows) {
                const key = String(r[type] ?? '').trim().toLowerCase()
                counts[type][key] = (counts[type][key] || 0) + Number(r.n)
            }
        }
        const out = groups.map(g => ({
            id: g.id,
            type: g.type,
            name: g.name,
            members: counts[g.type][String(g.name).trim().toLowerCase()] || 0
        }))
        out.sort((a, b) => a.type.localeCompare(b.type) || byName(a.name, b.name))
        res.send(out)
    },

    create: async (req, res) => {
        const type = checkType(req.body.type)
        const name = cleanName(req.body.name)
        await assertUnique(type, name)
        const group = await db.group.create({ type, name })
        res.send(group)
    },

    update: async (req, res) => {
        const group = await findGroup(req.params.id)
        const name = cleanName(req.body.name)
        await assertUnique(group.type, name, group.id)
        const oldName = group.name
        const type = group.type

        const result = await db.sequelize.transaction(async (t) => {
            group.name = name
            await group.save({ transaction: t })
            const [membersUpdated] = await db.member.update(
                { [type]: name },
                { where: { [type]: oldName }, transaction: t }
            )
            return membersUpdated
        })
        res.send({ group, membersUpdated: result })
    },

    delete: async (req, res) => {
        const group = await findGroup(req.params.id)
        const type = group.type
        const inUse = await db.member.count({ where: { [type]: group.name } })
        const reassignRaw = req.query.reassign
        const hasReassign = typeof reassignRaw === 'string' && reassignRaw.trim() !== ''

        if (inUse > 0 && !hasReassign) {
            throw fail(
                `${inUse} member${inUse === 1 ? ' is' : 's are'} in the '${group.name}' ${LABELS[type]}. ` +
                'Choose where to move them first.',
                409
            )
        }

        let target = null
        if (hasReassign) {
            const wanted = reassignRaw.trim()
            if (isNA(wanted)) {
                if (type === 'ministry') throw fail('Every member needs a ministry. Choose another ministry to move them to.')
                target = 'N/A'
            } else {
                if (sameName(wanted, group.name)) throw fail(`Choose a different ${LABELS[type]} to move members to`)
                const others = await db.group.findAll({ where: { type }, attributes: ['id', 'name'] })
                const match = others.find(g => g.id !== group.id && sameName(g.name, wanted))
                if (!match) throw fail(`There is no ${LABELS[type]} named '${wanted}'`)
                target = match.name
            }
        }

        const membersMoved = await db.sequelize.transaction(async (t) => {
            let moved = 0
            if (target !== null) {
                [moved] = await db.member.update(
                    { [type]: target },
                    { where: { [type]: group.name }, transaction: t }
                )
            }
            await group.destroy({ transaction: t })
            return moved
        })
        res.send({ deleted: true, membersMoved })
    }
}

const _ = require('lodash')
const db = require('../models')
const Joi = require('joi')
const {Op, Sequelize } = require("sequelize")
require('dotenv').config()
const path = require('path');
const axios = require('axios');
const { issueDevice } = require('../utils/device')
const { sendTexts, createBatch } = require('../utils/bulkSms')
const { normalizePhone } = require('../utils/phone')
const { joiPhone } = require('../utils/phone')

// Member whose first or second phone matches (for linking a sent SMS to them)
async function findByPhone(phone) {
    const normalized = normalizePhone(phone)
    if (!normalized) return null
    return db.member.findOne({ where: { [Op.or]: [{ phone: normalized }, { phone_two: normalized }] } })
}


// Optional fields: emergency contact, date joined, portfolio
const extraFields = () => ({
    emergency_contact_name: Joi.string().trim().max(100).allow(null, ''),
    emergency_contact_phone: joiPhone().allow(null, '').label('Emergency contact phone'),
    date_joined: Joi.date().iso().max('now').allow(null, '')
        .messages({ 'date.max': 'Date of joining cannot be in the future' }),
    portfolio: Joi.string().trim().max(100).allow(null, '')
})
// Only fields that were sent; '' becomes null
function extraValues(v) {
    const out = {}
    for (const key of ['emergency_contact_name', 'emergency_contact_phone', 'portfolio']) {
        if (v[key] !== undefined) out[key] = v[key] || null
    }
    if (v.date_joined !== undefined) {
        out.date_joined = v.date_joined ? localDay(new Date(v.date_joined)) : null
    }
    return out
}
function localDay(d) {
    const pad = n => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const today = () => localDay(new Date())

module.exports = {


    getMembers: async(req, res)=>{
        let members = await db.member.findAll({})
        res.send(members)
    },

    create: async (req, res) => {
        // The public sign-up page sets register_device so the member's phone is
        // linked for attendance check-in. Admin-created members don't link a device.
        const registerDevice = req.body.register_device === true || req.body.register_device === 'true'
        delete req.body.register_device

        function validExtOfficer(member){
            const schema = Joi.object({
                name:Joi.string().required(),
                phone: joiPhone().required(),
                phone_two: joiPhone().allow(null, ''),
                dob: Joi.date().required(),
                status: Joi.string().valid('married', 'single','child'),
                ministry: Joi.string().required(),
                department: Joi.string().required(),
                cell: Joi.string().required(),
                location: Joi.string().required(),
                profession: Joi.string().trim().max(100).required().label('Profession').messages({ 'string.empty': 'Profession is required', 'any.required': 'Profession is required' }),
                ...extraFields(),
                member_type: Joi.string().valid('member', 'visitor').default('member'),
                latitude: Joi.number().min(-90).max(90).allow(null),
                longitude: Joi.number().min(-180).max(180).allow(null)
            })
            return schema.validate(member)
        }
        const validate = validExtOfficer(req.body)
        if (validate.error) return res.status(400).send(validate.error.details[0].message)

        // Phones come from the validated value, which holds the normalised format
        let member = {
            'name': req.body.name,
            'phone': validate.value.phone,
            'phone_two': validate.value.phone_two || null,
            'dob': req.body.dob,
            'status': req.body.status,
            'location': req.body.location,
            'profession': validate.value.profession,
            'ministry': req.body.ministry,
            'cell': req.body.cell,
            'department': req.body.department,
            'latitude': req.body.latitude ?? null,
            'longitude': req.body.longitude ?? null,
            'member_type': validate.value.member_type,
            ...extraValues(validate.value),
        }
        if (!member.date_joined) member.date_joined = today()
        // Portfolio is set by church staff, not on the public sign-up page.
        // There the person chooses member or visitor (member if not given).
        if (registerDevice) {
            member.portfolio = null
            if (req.body.member_type !== 'visitor') member.member_type = 'member'
        }

        member = await db.member.create(member)

        if (registerDevice) {
            const deviceToken = await issueDevice(req, res, member.id)
            return res.send({ ...member.toJSON(), deviceToken })
        }

        res.send(member)
    }, 

    update: async (req, res) => {
        function validExtOfficer(member){
            const schema = Joi.object({
                name:Joi.string().allow(null),
                phone: joiPhone(),
                phone_two: joiPhone().allow(null, ''),
                dob: Joi.date().allow(null),
                status: Joi.string().valid('married', 'single','child'),
                ministry: Joi.string().allow(null),
                department: Joi.string().allow(null),
                cell: Joi.string().allow(null),
                location: Joi.string().allow(null),
                profession: Joi.string().trim().max(100).label('Profession').messages({ 'string.empty': 'Profession is required', 'string.base': 'Profession is required' }),
                ...extraFields(),
                member_type: Joi.string().valid('member', 'visitor')
            }).unknown(true)
            return schema.validate(member)
        }
        const validate = validExtOfficer(req.body)
        if (validate.error) return res.status(400).send(validate.error.details[0].message)

        let member = {
            'name': req.body.name,
            'phone': validate.value.phone,
            'phone_two': validate.value.phone_two === undefined ? undefined : (validate.value.phone_two || null),
            'dob': req.body.dob,
            'status': req.body.status,
            'location': req.body.location,
            'profession': validate.value.profession,
            'ministry': req.body.ministry,
            'cell': req.body.cell,
            'department': req.body.department,
            'member_type': validate.value.member_type,
            ...extraValues(validate.value)
        }

        member = await db.member.update(member, {
            where:{id : req.params.id}
        })

        res.send(member)
    }, 
    // Admin sets/moves/clears a member's map pin. Send nulls to remove it.
    // Visitor -> member (joining today) or back to visitor
    setType: async (req, res) => {
        const { value, error } = Joi.object({ member_type: Joi.string().valid('member', 'visitor').required() }).validate(req.body || {})
        if (error) return res.status(400).send('Type must be member or visitor')
        const member = await db.member.findByPk(req.params.id)
        if (!member) return res.status(404).send('Member not found')
        if (member.member_type === 'visitor' && value.member_type === 'member') member.date_joined = today()
        member.member_type = value.member_type
        await member.save()
        res.send(member)
    },

    setLocation: async (req, res) => {
        const schema = Joi.object({
            latitude: Joi.number().min(-90).max(90).allow(null).required(),
            longitude: Joi.number().min(-180).max(180).allow(null).required()
        })
        const { value, error } = schema.validate(req.body, { stripUnknown: true })
        if (error) return res.status(400).send(error.details[0].message)

        const member = await db.member.findByPk(req.params.id)
        if (!member) return res.status(404).send('member not found')
        member.latitude = value.latitude
        member.longitude = value.longitude
        await member.save()
        res.send(member)
    },

    delete: async(req, res) =>{
       let member = await db.member.destroy({
            where: {
              id: req.params.id
            }
          });
          res.sendStatus(200)
    },
     // ***********************************************SEARCH
     search: async (req, res) => {
        const {searchValue, startDate, endDate} = req.body

        const whereClause = {};
        
        if (searchValue) {
              whereClause[Op.or] = [
                { name: { [Op.like]: `%${searchValue}%` } },
                { phone: { [Op.like]: `%${searchValue}%` } },
                { phone_two: { [Op.like]: `%${searchValue}%` } },
                { dob: { [Op.like]: `%${searchValue}%` } },
                { status: { [Op.like]: `%${searchValue}%` } },
                { cell: { [Op.like]: `%${searchValue}%` } },
                { department: { [Op.like]: `%${searchValue}%` } },
                { ministry: { [Op.like]: `%${searchValue}%` } },
                { location: { [Op.like]: `%${searchValue}%` } },
                { profession: { [Op.like]: `%${searchValue}%` } },
                { portfolio: { [Op.like]: `%${searchValue}%` } },
                { emergency_contact_name: { [Op.like]: `%${searchValue}%` } },
                // Add more columns as needed
              ]
          }

        if (startDate && endDate) {
            whereClause.createdAt = { [Op.between]: [startDate, endDate] };
        }
    
        const searchResults = await db.member.findAll({
            where: whereClause,
        });
     
        res.send(searchResults)
    },
    // Errors (with Arkesel's reason) go to the error handler in server.js,
    // which sends the message text so the page can show it in a toast
    // Single SMS (older clients); recorded in the delivery history like the rest
    sendMessage: async (req, res) => {
        const member = req.body.recipient ? await findByPhone(req.body.recipient) : null
        const batch = await createBatch('manual', String(req.body.message || '').slice(0, 60), req.auth && req.auth.username)
        const result = await sendTexts([{ member, name: member && member.name, phone: req.body.recipient, text: req.body.message }], { batch })
        if (!result.sent) throw Object.assign(new Error(result.error || 'Message not sent'), { status: 400, expose: true })
        res.send({ message: 'Message sent successfully', batchId: batch.id })
    }
}   
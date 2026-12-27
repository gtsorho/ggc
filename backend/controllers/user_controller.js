const db = require('../models')
const { Sequelize } = require('sequelize')
const Joi = require('joi')
require('dotenv').config()
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')

const ROLES = ['admin', 'officer']

function signToken(user) {
    return jwt.sign({ id: user.id, username: user.username, role: user.role }, process.env.JWT_SECRET)
}

// Stops the last admin from being demoted or deleted, which would lock
// everyone out of finance, settings and user management.
async function wouldRemoveLastAdmin(userId) {
    const user = await db.user.findByPk(userId)
    if (!user || user.role !== 'admin') return false
    const admins = await db.user.count({ where: { role: 'admin' } })
    return admins <= 1
}

module.exports = {

    getUsers: async(req, res)=>{
        let users = await db.user.findAll({
          attributes:['id', 'username', 'role'],
          order: [['username', 'ASC']]
        })
        res.send(users)
    },

    // Current user: { id, username, role } — loaded fresh from the DB by the auth middleware
    findUser:  async (req, res) => {
      res.send(req.auth)
    },

    create: async (req, res) => {
        const schema = Joi.object({
            username: Joi.string().trim().required(),
            password: Joi.string().min(6).required(),
            repeat_password: Joi.any().valid(Joi.ref('password')).required()
                .messages({ 'any.only': 'passwords do not match' }),
            role: Joi.string().valid(...ROLES).default('officer')
        }).unknown(true)

        const { value, error } = schema.validate(req.body)
        if (error) return res.status(400).send(error.details[0].message)

        const existing = await db.user.findOne({where:{username:value.username}})
        if(existing) return res.status(400).send('username already exists')

        const salt = await bcrypt.genSalt(10)
        const user = await db.user.create({
            username: value.username,
            password: await bcrypt.hash(value.password, salt),
            role: value.role
        })

        res.send({ id: user.id, username: user.username, role: user.role })
    },

    update: async (req, res) => {
        const schema = Joi.object({
            username: Joi.string().trim(),
            password: Joi.string().min(6).allow('', null),
            repeat_password: Joi.any(),
            role: Joi.string().valid(...ROLES)
        }).unknown(true)

        const { value, error } = schema.validate(req.body)
        if (error) return res.status(400).send(error.details[0].message)

        const user = await db.user.findByPk(req.params.id)
        if (!user) return res.status(404).send('user not found')

        // Only whitelisted fields can change (previously the whole request body was saved)
        const changes = {}

        if (value.username && value.username !== user.username) {
            const taken = await db.user.findOne({ where: { username: value.username } })
            if (taken) return res.status(400).send('username already exists')
            changes.username = value.username
        }

        if (value.password) {
            if (value.password !== value.repeat_password) return res.status(400).send('passwords do not match')
            const salt = await bcrypt.genSalt(10)
            changes.password = await bcrypt.hash(value.password, salt)
        }

        if (value.role && value.role !== user.role) {
            if (value.role !== 'admin' && await wouldRemoveLastAdmin(user.id)) {
                return res.status(400).send('You cannot remove the last admin. Make another user an admin first.')
            }
            changes.role = value.role
        }

        await user.update(changes)
        res.send({ id: user.id, username: user.username, role: user.role })
    },

    delete: async(req, res) =>{
        if (Number(req.params.id) === req.auth.id) {
            return res.status(400).send('You cannot delete your own account.')
        }
        if (await wouldRemoveLastAdmin(req.params.id)) {
            return res.status(400).send('You cannot delete the last admin.')
        }
        await db.user.destroy({ where: { id: req.params.id } })
        res.sendStatus(200)
    },

    login: async (req, res) => {
        // Ignore surrounding spaces and letter case ("Ggc.admin " from a phone
        // keyboard should still match "ggc.admin")
        const username = String(req.body.username || '').trim()
        if (!username) return res.status(400).send('invalid username')
        let user = await db.user.findOne({
            where: Sequelize.where(Sequelize.fn('LOWER', Sequelize.col('username')), username.toLowerCase())
        })
        if(!user) return res.status(400).send('invalid username')

        const validPass = await bcrypt.compare(req.body.password || '', user.password)
        if(!validPass) return res.status(400).send('invalid password')

        res.json(signToken(user))
      },
}

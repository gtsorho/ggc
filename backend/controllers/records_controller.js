const _ = require('lodash')
const db = require('../models')
const { requireActiveLedgerHead } = require('../utils/activeLedger')
const Joi = require('joi')
const {Op, Sequelize } = require("sequelize")
require('dotenv').config()
const path = require('path');


module.exports = {


    // Suggested figures for a service record, worked out from the app's data.
    // GET /api/records/prefill?date=YYYY-MM-DD  (no date → the latest service
    // day that doesn't have a record yet, else today)
    prefill: async (req, res) => {
        const activeLedger_head = await requireActiveLedgerHead()
        const pad = n => String(n).padStart(2, '0')
        const today = (d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)(new Date())
        const onDay = (column, day) => Sequelize.where(Sequelize.fn('DATE', Sequelize.col(column)), day)
        const existingFor = day => db.record.findOne({
            where: { [Op.and]: [{ ledgerHeadId: activeLedger_head.id }, onDay('date', day)] }
        })

        let date = req.query.date
        if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            throw Object.assign(new Error('Date must be YYYY-MM-DD'), { status: 400, expose: true })
        }
        if (!date) {
            // Most recent service days first; pick the first without a record
            const days = await db.attendance_session.findAll({
                attributes: [[Sequelize.fn('DISTINCT', Sequelize.col('date')), 'date']],
                where: { date: { [Op.lte]: today } },
                order: [['date', 'DESC']],
                limit: 10,
                raw: true
            })
            for (const d of days) {
                if (!(await existingFor(d.date))) { date = d.date; break }
            }
            date = date || today
        }

        const sessions = await db.attendance_session.findAll({ where: { date }, order: [['id', 'ASC']], raw: true })
        const sessionIds = sessions.map(s => s.id)
        const checkins = sessionIds.length
            ? await db.attendance.findAll({ where: { attendanceSessionId: { [Op.in]: sessionIds } }, attributes: ['memberId', 'attendanceSessionId'], raw: true })
            : []
        const perSession = sessions.map(s => ({
            id: s.id, title: s.title, count: checkins.filter(c => c.attendanceSessionId === s.id).length
        }))
        const attendance = new Set(checkins.map(c => c.memberId)).size // each person once per day

        const newMembers = await db.member.findAll({ where: onDay('createdAt', date), attributes: ['id', 'name'], raw: true })

        const sumFor = async model => {
            const rows = await model.findAll({
                where: { [Op.and]: [{ ledgerHeadId: activeLedger_head.id }, onDay('date', date)] },
                attributes: ['amount', 'category'].filter(a => model.rawAttributes[a]),
                raw: true
            })
            return { total: Math.round(rows.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100, rows }
        }
        const income = await sumFor(db.income)
        const tithe = await sumFor(db.tithe)
        const byCategory = {}
        for (const r of income.rows) {
            const key = r.category || 'Uncategorised'
            byCategory[key] = Math.round(((byCategory[key] || 0) + (Number(r.amount) || 0)) * 100) / 100
        }

        const existing = await existingFor(date)

        res.send({
            date,
            attendance,
            vips: newMembers.length,
            income: income.total,
            tithe: tithe.total,
            details: {
                sessions: perSession,
                newMembers: newMembers.map(m => m.name),
                incomeEntries: income.rows.length,
                incomeByCategory: Object.entries(byCategory).map(([category, total]) => ({ category, total })),
                titheEntries: tithe.rows.length
            },
            existingRecordId: existing ? existing.id : null
        })
    },

    getRecords: async(req, res)=>{
        let activeLedger_head = await requireActiveLedgerHead()

        let records = await db.record.findAll({
            where:{ledgerHeadId:activeLedger_head.id}
        })
        res.send(records)
    },

    create: async (req, res) => {
        let activeLedger_head = await requireActiveLedgerHead()

        function validExtOfficer(record){
            const schema = Joi.object({
                attendance:Joi.number().allow(null),
                vips:Joi.number().allow(null),
                income: Joi.number().allow(null),
                date: Joi.date().required(null)                
            })
            return schema.validate(record)
        }
        const validate = validExtOfficer(req.body) 
        if (validate.error) return res.status(400).send(validate.error.details[0].message)

         record = {
            'ledgerHeadId':activeLedger_head.id,
            'attendance': req.body.attendance,
            'vips': req.body.vips,
            'income': req.body.income,
            'date': req.body.date,
        }

        record = await db.record.create(record)

        res.send(record)
    }, 

    update: async (req, res) => {
        function validExtOfficer(record){
            const schema = Joi.object({
                attendance:Joi.number().allow(null),
                vips:Joi.number().allow(null),
                income: Joi.number().allow(null),
                date: Joi.date().required(null) 
            }).unknown(true)
            return schema.validate(record)
        }
        const validate = validExtOfficer(req.body) 
        if (validate.error) return res.status(400).send(validate.error.details[0].message)

         record = {
            'attendance': req.body.attendance,
            'vips': req.body.vips,
            'income': req.body.income,
            'date': req.body.date,
        }

        record = await db.record.update(record, {
            where:{id : req.params.id}
        })

        res.send(record)
    }, 
    delete: async(req, res) =>{
       let record = await db.record.destroy({
            where: {
              id: req.params.id
            }
          });
          res.sendStatus(200)
    },
     // ***********************************************SEARCH
     search: async (req, res) => {
        let activeLedger_head = await requireActiveLedgerHead()

        function isValidDate(dateString) {
            const regexDate = /^\d{4}-\d{2}-\d{2}$/;
            return regexDate.test(dateString);
          }

        const {searchValue, startDate, endDate} = req.body

        const whereClause = {
            ledgerHeadId: activeLedger_head.id
        };
        
        if (searchValue) {
            if (isValidDate(searchValue)) {
              whereClause.date = searchValue;
            }
          }

        if (startDate && endDate) {
            whereClause.createdAt = { [Op.between]: [startDate, endDate] };
        }
    
        const searchResults = await db.record.findAll({
            where: whereClause,
        });
     
        res.send(searchResults)
    }
}
const _ = require('lodash')
const db = require('../models')
const { requireActiveLedgerHead } = require('../utils/activeLedger')
const Joi = require('joi')
const { Op, Sequelize } = require("sequelize")
require('dotenv').config()
const path = require('path');
const lc = require('./ledger_controller')
const mc = require('./members_controller')
const axios = require('axios')
const notifications = require('../utils/notifications')


module.exports = {


    getTithes: async (req, res) => {
        let activeLedger_head = await requireActiveLedgerHead()

        let tithes = await db.tithe.findAll({
            where: { ledgerHeadId: activeLedger_head.id },
            include: db.member
        })
        res.send(tithes)
    },

    create: async (req, res) => {
        let activeLedger_head = await requireActiveLedgerHead()

        function validExtOfficer(tithe) {
            const schema = Joi.object({
                amount: Joi.number().required(),
                date: Joi.date().required(),
                memberId: Joi.number().required()
            })
            return schema.validate(tithe)
        }
        const validate = validExtOfficer(req.body)
        if (validate.error) return res.status(400).send(validate.error.details[0].message)

        tithe = {
            'ledgerHeadId': activeLedger_head.id,
            'memberId': req.body.memberId,
            'amount': req.body.amount,
            'date': req.body.date
        }

        tithe = await db.tithe.create(tithe)
        res.send(tithe)
    },
    update: async (req, res) => {
        function validExtOfficer(tithe) {
            const schema = Joi.object({
                amount: Joi.number().allow(null),
                date: Joi.date().allow(null),
            }).unknown(true)
            return schema.validate(tithe)
        }
        const validate = validExtOfficer(req.body)
        if (validate.error) return res.status(400).send(validate.error.details[0].message)

        tithe = {
            'amount': req.body.amount,
            'date': req.body.date,
        }

        tithe = await db.tithe.update(tithe, {
            where: { id: req.params.id }
        })

        res.send(tithe)
    },

    delete: async (req, res) => {
        let tithe = await db.tithe.destroy({
            where: {
                id: req.params.id
            }
        });
        res.sendStatus(200)
    },
    // *********************************************************
    merge: async (req, res) => {
        const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];

        try {
            let tithes = await db.tithe.findAll({
                where: { merged: false },
                include: db.member
            })

            const ledgerPromises = tithes.map(tithe => lc.createLedgerInt(
                {
                    'category': 'tithe',
                    'description': 'tithe' + months[new Date(tithe.date).getMonth()],
                    'receivable_src': tithe.member.name,
                    'payable_dest': null,
                    'account_no': tithe.member.phone,
                    'credit': tithe.amount,
                    'debit': 0,
                }
            ));

            await Promise.all(ledgerPromises);

            await db.tithe.update({ merged: true }, {
                where: {
                    id: tithes.map(tithe => tithe.id),
                },
            });

            let resMsg = ''

            // Receipts (Settings → Notifications): each payer gets their own,
            // in the background so a failed SMS can't fail the merge
            notifications.sendTitheReceipts(tithes)

            await lc.updateBalance();
            res.send('created successfully. ' + resMsg);
        } catch (error) {
            res.status(400).send(error.message)
        }
    },

    search: async (req, res) => {
        function isValidDate(dateString) {
            const regexDate = /^\d{4}-\d{2}-\d{2}$/;
            return regexDate.test(dateString);
        }

        let activeLedger_head = await requireActiveLedgerHead()

        const { searchValue, startDate, endDate } = req.body;

        const whereClause = {
            ledgerHeadId: activeLedger_head.id
        };

        if (searchValue) {
            if (isValidDate(searchValue)) {
                whereClause[Op.or] = [
                    { '$tithes.date$': searchValue },
                ];
            } else {
                whereClause[Op.or] = [
                    { '$member.name$': { [Op.like]: `%${searchValue}%` } },
                ];
            }
        }

        if (startDate && endDate) {
            whereClause[Op.and] = [
                { '$tithes.createdAt$': { [Op.between]: [startDate, endDate] } },
            ];
        }

        const searchResults = await db.tithe.findAll({
            include: [
                {
                    model: db.member,
                    attributes: ['id', 'name'],
                    where: whereClause,
                },
            ],
        });

        res.send(searchResults);
    }

}
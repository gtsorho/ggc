const express = require('express')
const nc = require('../controllers/notifications_controller')

// Settings → Notifications (mounted behind requireAdmin in server.js, which logs the user in)
const router = express.Router()

router.get('/', nc.get)
router.post('/', nc.save)

module.exports = router

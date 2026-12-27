const express = require('express')
const oc = require('../controllers/overview_controller')
const authenticateToken = require('../middleware/auth')

// People overview (no finance) — admins and officers
const router = express.Router()

router.get('/', authenticateToken, oc.summary)

module.exports = router

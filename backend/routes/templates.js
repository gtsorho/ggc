const express = require('express')
const cc = require('../controllers/templates_controller')
const authenticateToken = require('../middleware/auth')

// Reusable SMS message templates (admins and officers)
const router = express.Router()

router.use(authenticateToken)

router.get('/', cc.list)
router.post('/', cc.create)
router.post('/update/:id', cc.update)
router.get('/delete/:id', cc.delete)
router.delete('/delete/:id', cc.delete)

module.exports = router

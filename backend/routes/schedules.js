const express = require('express')
const sc = require('../controllers/schedules_controller')
const authenticateToken = require('../middleware/auth')

// Scheduled SMS — admins and officers
const router = express.Router()
router.use(authenticateToken)

router.get('/', sc.list)
router.post('/', sc.create)
router.post('/preview', sc.preview)
router.post('/update/:id', sc.update)
router.post('/toggle/:id', sc.toggle)
router.post('/run/:id', sc.runNow)
router.get('/runs/:id', sc.runs)
router.get('/delete/:id', sc.delete)
router.delete('/delete/:id', sc.delete)

module.exports = router

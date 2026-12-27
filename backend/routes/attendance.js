const express = require('express')
const cc = require('../controllers/attendance_controller')
const authenticateToken = require('../middleware/auth')
const rateLimit = require('../middleware/rateLimit')

const router = express.Router()

// Public — used by the /checkin page members reach from the entrance QR code.
// The whole church may share one Wi-Fi IP, so limits are generous.
const checkinLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 300 })
const lookupLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 100 })

router.post('/checkin', checkinLimit, cc.checkin)
router.post('/link', lookupLimit, cc.link)
router.post('/register', lookupLimit, cc.register)

// Admin
router.get('/sessions', authenticateToken, cc.getSessions)
router.post('/sessions', authenticateToken, cc.createSession)
router.post('/sessions/:id/toggle', authenticateToken, cc.toggleSession)
router.post('/sessions/:id/regenerate', authenticateToken, cc.regenerateCode)
router.get('/sessions/:id/delete', authenticateToken, cc.deleteSession)
router.get('/sessions/:id/attendees', authenticateToken, cc.getAttendees)
router.post('/sessions/:id/mark', authenticateToken, cc.markManually)
router.get('/attendees/:attendanceId/delete', authenticateToken, cc.removeAttendee)

module.exports = router

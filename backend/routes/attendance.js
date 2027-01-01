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
router.post('/sessions/:id/extend', authenticateToken, cc.extendSession)
router.post('/sessions/:id/regenerate', authenticateToken, cc.regenerateCode)
router.get('/sessions/:id/delete', authenticateToken, cc.deleteSession)
router.get('/sessions/:id/attendees', authenticateToken, cc.getAttendees)
router.post('/sessions/:id/mark', authenticateToken, cc.markManually)
router.get('/attendees/:attendanceId/delete', authenticateToken, cc.removeAttendee)

// Manual roster (attendance without the QR code)
router.get('/sessions/:id/roster', authenticateToken, cc.getRoster)
router.post('/sessions/:id/roster', authenticateToken, cc.setRoster)

// Missed-services follow-up SMS
router.get('/followup', authenticateToken, cc.getFollowup)
router.post('/followup', authenticateToken, cc.saveFollowup)
router.get('/followup/preview', authenticateToken, cc.previewFollowup)
router.post('/followup/run', authenticateToken, cc.runFollowup)
router.get('/followup/history', authenticateToken, cc.followupHistory)

module.exports = router

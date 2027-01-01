const express = require('express')
const multer = require('multer')
const sc = require('../controllers/sms_controller')
const authenticateToken = require('../middleware/auth')

const router = express.Router()
const upload = multer()

// Delivery reports from Arkesel: public, protected by the secret token in the URL
router.all('/callback/:token', upload.none(), sc.callback)

// Admins and officers (tithe receipts are hidden from officers)
router.post('/send', authenticateToken, sc.send)
router.get('/batches', authenticateToken, sc.batches)
router.get('/batches/:id', authenticateToken, sc.batch)
router.post('/batches/:id/retry', authenticateToken, sc.retry)
router.get('/member/:id', authenticateToken, sc.forMember)

module.exports = router

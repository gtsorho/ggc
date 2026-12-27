const express = require('express')
const multer = require('multer')
const gc = require('../controllers/groups_controller')
const authenticateToken = require('../middleware/auth')

// Departments, ministries and cells. Listing names is public (sign-up and
// check-in pages need it); managing them needs an admin or officer login.
const router = express.Router()
const upload = multer()

router.get('/', gc.list)
router.get('/manage', authenticateToken, gc.manage)
router.post('/', [authenticateToken, upload.none()], gc.create)
router.post('/update/:id', [authenticateToken, upload.none()], gc.update)
router.get('/delete/:id', authenticateToken, gc.delete)
router.delete('/delete/:id', authenticateToken, gc.delete)

module.exports = router

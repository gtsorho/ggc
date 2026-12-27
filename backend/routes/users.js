const express = require('express');
const authenticateToken = require('../middleware/auth');
const requireAdmin = require('../middleware/requireAdmin');
const uc = require('../controllers/user_controller');
const multer = require('multer');
const router = express.Router();

const upload = multer()

// Any logged-in user
router.get('/auth', authenticateToken, uc.findUser);
router.post('/login', upload.fields([]), uc.login);

// User management: admins only. (Creating users used to need no login at all,
// which let anyone create an account.)
router.get('/', requireAdmin, uc.getUsers);
router.post('/', [requireAdmin, upload.fields([])], uc.create);
router.post('/update/:id', [requireAdmin, upload.fields([])], uc.update);
router.get('/delete/:id', requireAdmin, uc.delete);
router.delete('/delete/:id', requireAdmin, uc.delete);

module.exports = router;

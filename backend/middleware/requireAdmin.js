const authenticateToken = require('./auth')

// Allows only admins. Runs authentication first if it hasn't run yet,
// so it can be mounted on its own in front of a whole router.
module.exports = function requireAdmin(req, res, next) {
    Promise.resolve(authenticateToken(req, res, (err) => {
        if (err) return next(err)
        if (req.auth.role !== 'admin') {
            return res.status(403).send('You do not have access to this. Ask an admin if you need it.')
        }
        next()
    })).catch(next)
}

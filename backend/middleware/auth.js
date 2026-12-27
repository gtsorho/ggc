const jwt = require('jsonwebtoken')
const db = require('../models')

// Verifies the JWT and loads the user from the database, so role changes and
// deleted accounts take effect immediately (not when the token expires).
// Sets req.auth = { id, username, role }.
module.exports = async function (req, res, next){
    // Already authenticated earlier in this request (router-level + route-level)
    if (req.auth) return next()

    let token = req.header('Authorization')
    if(!token) return res.status(401).send('Access denied. No token provided')
    token = token.split(' ')[1]

    let decoded
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET)
    } catch (error) {
        return res.status(401).send('Your session is invalid or has expired. Please log in again.')
    }

    const user = await db.user.findByPk(decoded.id, { attributes: ['id', 'username', 'role'] })
    if (!user) return res.status(401).send('This account no longer exists. Please log in again.')

    req.auth = { id: user.id, username: user.username, role: user.role }
    next()
}

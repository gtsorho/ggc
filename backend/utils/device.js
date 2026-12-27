const crypto = require('crypto')
const db = require('../models')

const COOKIE_NAME = 'ggc_device'
// Browsers cap cookie lifetime at ~400 days
const COOKIE_MAX_AGE = 400 * 24 * 60 * 60 * 1000

function hashToken(token) {
    return crypto.createHash('sha256').update(String(token)).digest('hex')
}

function readCookie(req, name) {
    const header = req.headers.cookie
    if (!header) return null
    for (const part of header.split(';')) {
        const [k, ...v] = part.trim().split('=')
        if (k === name) return decodeURIComponent(v.join('='))
    }
    return null
}

// The client sends the token from localStorage; the HttpOnly cookie is a backup
// for browsers that clear script storage (e.g. Safari after 7 days of no visits).
function getDeviceToken(req) {
    return (req.body && req.body.deviceToken) || readCookie(req, COOKIE_NAME)
}

function setDeviceCookie(req, res, token) {
    res.cookie(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: req.secure,
        maxAge: COOKIE_MAX_AGE,
        path: '/'
    })
}

// Creates a device for the member and returns the raw token (only time it's ever visible)
async function issueDevice(req, res, memberId) {
    const token = crypto.randomBytes(32).toString('base64url')
    await db.device.create({
        token_hash: hashToken(token),
        memberId,
        user_agent: (req.headers['user-agent'] || '').slice(0, 512),
        last_seen_at: new Date()
    })
    setDeviceCookie(req, res, token)
    return token
}

async function findDevice(token) {
    if (!token) return null
    return db.device.findOne({
        where: { token_hash: hashToken(token) },
        include: [db.member]
    })
}

module.exports = { getDeviceToken, setDeviceCookie, issueDevice, findDevice }

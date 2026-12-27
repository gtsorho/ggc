// Tiny in-memory rate limiter (per IP) for the public check-in endpoints,
// so nobody can hammer the phone lookup to discover members.
module.exports = function rateLimit({ windowMs, max }) {
    const hits = new Map()

    setInterval(() => {
        const now = Date.now()
        for (const [ip, entry] of hits) if (entry.reset < now) hits.delete(ip)
    }, windowMs).unref()

    return function (req, res, next) {
        const ip = req.ip || req.socket.remoteAddress
        const now = Date.now()
        let entry = hits.get(ip)
        if (!entry || entry.reset < now) {
            entry = { count: 0, reset: now + windowMs }
            hits.set(ip, entry)
        }
        entry.count++
        if (entry.count > max) {
            return res.status(429).send({ message: 'Too many attempts. Please wait a few minutes and try again.' })
        }
        next()
    }
}

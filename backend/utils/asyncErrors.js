// Express 4 ignores promises returned by route handlers, so an error thrown in
// an async controller becomes an unhandled rejection and crashes Node.
// This patch forwards those errors to Express's error handler (in server.js)
// so one bad request returns a 500/4xx instead of taking the server down.
// (Same approach as the express-async-errors package; Express 5 does this natively.)
const Layer = require('express/lib/router/layer')

const originalHandle = Layer.prototype.handle_request

Layer.prototype.handle_request = function (req, res, next) {
    const fn = this.handle
    // Error-handling middleware (4 args) keeps the original behaviour
    if (fn.length > 3) return originalHandle.call(this, req, res, next)
    try {
        const result = fn(req, res, next)
        if (result && typeof result.catch === 'function') result.catch(next)
    } catch (error) {
        next(error)
    }
}

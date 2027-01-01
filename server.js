require('dotenv').config({ path: require('path').join(__dirname, '.env') })
const express = require('express')
require('./backend/utils/asyncErrors') // must load before routes are defined
const path = require('path')
const serveStatic = require('serve-static')
const tithes = require('./backend/routes/tithes')
const income = require('./backend/routes/income')
const debts = require('./backend/routes/debts')
const expenses = require('./backend/routes/expenses')
const member = require('./backend/routes/member')
const ledger = require('./backend/routes/ledger')
const records = require('./backend/routes/records')
const users = require('./backend/routes/users')
const dashboard = require('./backend/routes/dashboard')
const settings = require('./backend/routes/setting')
const events = require('./backend/routes/events')
const attendance = require('./backend/routes/attendance')
const groups = require('./backend/routes/groups')
const templates = require('./backend/routes/templates')
const overview = require('./backend/routes/overview')
const schedules = require('./backend/routes/schedules')
const notificationRoutes = require('./backend/routes/notifications')
const smsRoutes = require('./backend/routes/sms')
const scheduler = require('./backend/utils/scheduler')
const followup = require('./backend/utils/followup')
const requireAdmin = require('./backend/middleware/requireAdmin')








const cors = require('cors');

const app = express()

// Set TRUST_PROXY=1 when running behind nginx/a load balancer so real client
// IPs (rate limiting) and HTTPS detection (secure cookies) work.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY)
app.use(express.json()) // for parsing application/json
app.use(express.urlencoded({ extended: true })) // for parsing application/x-www-form-urlencoded

app.use(cors({
    origin: '*'
}));

// Finance, dashboard and settings: admins only (officers get 403)
app.use('/api/tithes', requireAdmin, tithes)
app.use('/api/incomes', requireAdmin, income)
app.use('/api/debts', requireAdmin, debts)
app.use('/api/expenses', requireAdmin, expenses)
app.use('/api/ledgers', requireAdmin, ledger)
app.use('/api/records', requireAdmin, records)
app.use('/api/dashboards', requireAdmin, dashboard)
app.use('/api/settings', requireAdmin, settings)
app.use('/api/notifications', requireAdmin, notificationRoutes) // automatic SMS switches

// Users: login/auth are open to all; user management is admin-only (inside the router)
app.use('/api/users', users)

// People features: admins and officers
app.use('/api/members', member)
app.use('/api/events', events)
app.use('/api/attendance', attendance)
app.use('/api/groups', groups)        // departments, ministries, cells
app.use('/api/templates', templates)  // SMS message templates
app.use('/api/schedules', schedules)  // scheduled SMS
app.use('/api/sms', smsRoutes)        // sending to members + delivery history
app.use('/api/overview', overview)    // people dashboard (no finance)



// Errors from any /api route end up here instead of crashing the process.
// The views display error.response.data, so send a plain-text message.
app.use('/api', (err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err.expose) return res.status(err.status || 400).send(err.message)
    console.error(`${req.method} ${req.originalUrl} failed:`, err)
    res.status(500).send('Something went wrong on the server. Please try again.')
})

app.use('/', serveStatic(path.join(__dirname,'/dist')))

app.get(/.*/, function(req, res){
    res.sendFile(path.join(__dirname, 'dist/index.html'))
})

  

const port = process.env.PORT || 3000
app.listen(port)

// Missed-services follow-up: runs on a timer once the DB is ready
followup.start()
scheduler.start()  // scheduled SMS, birthday wishes and event reminders, checked every minute
console.log('listening on port:' + port)

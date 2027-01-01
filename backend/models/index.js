const {Sequelize, DataTypes}  = require("sequelize");
const member = require('./member')
const tithe = require('./tithe')
const income = require('./income')
const expense = require('./expense')
const debt = require('./debt')
const ledger_head = require('./ledger_head')
const ledger = require('./ledger')
const record = require('./record')
const user = require('./user')
const setting = require('./setting')
const event = require('./event')
const device = require('./device')
const attendance_session = require('./attendance_session')
const attendance = require('./attendance')
const group = require('./group')
const message_template = require('./message_template')
const followup_config = require('./followup_config')
const absence_alert = require('./absence_alert')
const scheduled_message = require('./scheduled_message')
const scheduled_message_run = require('./scheduled_message_run')
const notification_setting = require('./notification_setting')
const notification_log = require('./notification_log')
const sms_batch = require('./sms_batch')
const sms_message = require('./sms_message')




require('dotenv').config()

const sequelize = new Sequelize(
   process.env.DB_NAME,
   process.env.DB_USER,
   process.env.DB_PASSWORD,
   {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || 3306,
      dialect: process.env.DB_DIALECT || 'mysql',
      logging: false
   }
);


const db = {}
db.sequelize = sequelize
db.Sequelize = Sequelize

db.member = member(sequelize, DataTypes)
db.tithe = tithe(sequelize, DataTypes)
db.income = income(sequelize, DataTypes)
db.expense = expense(sequelize, DataTypes)
db.debt = debt(sequelize, DataTypes)
db.ledger_head = ledger_head(sequelize, DataTypes)
db.ledger = ledger(sequelize, DataTypes)
db.record = record(sequelize, DataTypes)
db.user = user(sequelize, DataTypes)
db.setting = setting(sequelize, DataTypes)
db.event = event(sequelize, DataTypes)
db.device = device(sequelize, DataTypes)
db.attendance_session = attendance_session(sequelize, DataTypes)
db.attendance = attendance(sequelize, DataTypes)
db.group = group(sequelize, DataTypes)
db.message_template = message_template(sequelize, DataTypes)
db.followup_config = followup_config(sequelize, DataTypes)
db.absence_alert = absence_alert(sequelize, DataTypes)
db.scheduled_message = scheduled_message(sequelize, DataTypes)
db.scheduled_message_run = scheduled_message_run(sequelize, DataTypes)
db.notification_setting = notification_setting(sequelize, DataTypes)
db.notification_log = notification_log(sequelize, DataTypes)
db.sms_batch = sms_batch(sequelize, DataTypes)
db.sms_message = sms_message(sequelize, DataTypes)




db.member.hasMany(db.tithe);
db.tithe.belongsTo(db.member);

db.ledger_head.hasMany(db.ledger)
db.ledger.belongsTo(db.ledger_head)

db.ledger_head.hasMany(db.tithe)
db.ledger_head.hasMany(db.income)
db.ledger_head.hasMany(db.expense)
db.ledger_head.hasMany(db.debt)
db.ledger_head.hasMany(db.record)


db.tithe.belongsTo(db.ledger_head)
db.income.belongsTo(db.ledger_head)
db.expense.belongsTo(db.ledger_head)
db.debt.belongsTo(db.ledger_head)
db.record.belongsTo(db.ledger_head)

// Attendance
db.member.hasMany(db.device, { onDelete: 'CASCADE' })
db.device.belongsTo(db.member)

db.member.hasMany(db.attendance, { onDelete: 'CASCADE' })
db.attendance.belongsTo(db.member)

db.attendance_session.hasMany(db.attendance, { onDelete: 'CASCADE' })
db.attendance.belongsTo(db.attendance_session)

// Missed-services follow-up
db.message_template.hasMany(db.followup_config, { onDelete: 'SET NULL' })
db.followup_config.belongsTo(db.message_template) // messageTemplateId: the SMS to send

db.member.hasMany(db.absence_alert, { onDelete: 'CASCADE' })
db.absence_alert.belongsTo(db.member)
db.attendance_session.hasMany(db.absence_alert, { onDelete: 'CASCADE' })
db.absence_alert.belongsTo(db.attendance_session)

// Scheduled SMS: optional linked template, and a history of runs
db.message_template.hasMany(db.scheduled_message, { onDelete: 'SET NULL' })
db.scheduled_message.belongsTo(db.message_template)
db.scheduled_message.hasMany(db.scheduled_message_run, { onDelete: 'CASCADE' })
db.scheduled_message_run.belongsTo(db.scheduled_message)

// SMS delivery history: one batch per send, one message per recipient
db.sms_batch.hasMany(db.sms_message, { onDelete: 'CASCADE' })
db.sms_message.belongsTo(db.sms_batch)
db.member.hasMany(db.sms_message, { onDelete: 'SET NULL' })
db.sms_message.belongsTo(db.member)


// Create the initial admin user from .env if it doesn't exist yet
async function seedAdminUser() {
   const username = process.env.SEED_ADMIN_USERNAME
   const password = process.env.SEED_ADMIN_PASSWORD
   if (!username || !password) return

   const existing = await db.user.findOne({ where: { username } })
   if (existing) return

   const bcrypt = require('bcrypt')
   const hashed = await bcrypt.hash(password, await bcrypt.genSalt(10))
   await db.user.create({ username, password: hashed, role: 'admin' })
   console.log(`Seeded admin user "${username}"`)
}

// Default groups (plus any names members already use), a starter follow-up
// template and the follow-up settings row. Only fills empty tables.
async function seedDefaults() {
   if (await db.group.count() === 0) {
      const defaults = {
         ministry: ['women', 'men', 'youth', 'children'],
         department: ['protocol', 'music'],
         cell: ['open house', 'glory chapel', 'porters', 'kodesh', 'sureReigners'],
      }
      for (const type of Object.keys(defaults)) {
         const used = await db.member.findAll({ attributes: [type], group: [type], raw: true })
         const names = new Set([...defaults[type], ...used.map(r => r[type])])
         for (const name of names) {
            if (!name || String(name).trim().toUpperCase() === 'N/A') continue
            await db.group.findOrCreate({ where: { type, name: String(name).trim() } })
         }
      }
      console.log('Seeded default departments, ministries and cells')
   }

   let template = null
   if (await db.message_template.count() === 0) {
      template = await db.message_template.create({
         title: 'We missed you',
         body: 'Hello {first_name}, we have missed you at church recently. We hope all is well with you. See you on Sunday! - {church}'
      })
      await db.message_template.create({
         title: 'Welcome',
         body: 'Welcome to {church}, {first_name}! We are glad you joined us. God bless you.'
      })
   }

   // Members added before "date joined" existed: use the day they were added
   const [, meta] = await sequelize.query('UPDATE members SET date_joined = DATE(createdAt) WHERE date_joined IS NULL')
   const filled = meta && (meta.affectedRows ?? meta.changedRows)
   if (filled) console.log(`Set date joined for ${filled} existing member(s)`)

   // Automatic SMS settings (all off to start). The old "send SMS on tithe"
   // switch lived in the generic settings table: carry its value over.
   if (await db.notification_setting.count() === 0) {
      const old = await db.setting.findOne({ where: { id: 1 } })
      const oldOn = !!old && String(old.value) === 'true'
      await db.notification_setting.create({
         tithe_enabled: oldOn,
         tithe_template: 'Hello {first_name}, thank you for your tithe of GHS {amount} on {date}. Receipt {receipt_no}. Have a blessed week! - {church}',
         birthday_template: 'Happy birthday {first_name}! The {church} family celebrates you today. May God bless you with joy and long life.',
         event_template: 'Hello {first_name}, a reminder: {event} is on {date} at {time}. We hope to see you there! - {church}',
      })
      console.log('Created notification settings' + (oldOn ? ' (tithe receipts kept on)' : ''))
   }

   if (await db.followup_config.count() === 0) {
      await db.followup_config.create({
         enabled: false,
         missed_count: 3,
         messageTemplateId: template ? template.id : null
      })
   }
}

// Resolves once tables exist; background jobs (follow-up scheduler) wait on this
db.ready = sequelize.sync({ alter: true,  force: false })
.then(async ()=>{
    console.log('all ch_db in sync')
    await seedAdminUser()
    await seedDefaults()
})
.catch((error) => {
   console.error('Database sync/seed failed: ', error)
})


sequelize.authenticate().then(() => {
   console.log('Connection has been established successfully to ch_db.');
}).catch((error) => {
   console.error('Unable to connect to the database: ', error);
});

module.exports = db
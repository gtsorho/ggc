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

sequelize.sync({ alter: true,  force: false })
.then(async ()=>{
    console.log('all ch_db in sync')
    await seedAdminUser()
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
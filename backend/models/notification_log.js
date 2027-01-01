// One batch of automatic SMS (a tithe merge, a day's birthdays, an event reminder)
module.exports = (sequelize, DataTypes) => {
    const notification_log = sequelize.define('notification_log', {
        kind: {
            type: DataTypes.ENUM('tithe', 'birthday', 'event'),
            allowNull: false
        },
        // What it was about, e.g. the event's subject or the birthday date
        label: { type: DataTypes.STRING(150), allowNull: true },
        recipients: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        sent: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        failed: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        skipped: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        error: { type: DataTypes.STRING(500), allowNull: true }
    })
    return notification_log
}

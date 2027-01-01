// Automatic SMS switches (single row), managed on the Settings page.
module.exports = (sequelize, DataTypes) => {
    const notification_setting = sequelize.define('notification_setting', {
        // Tithe receipts: each payer gets their own receipt when tithes are merged
        tithe_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        tithe_template: { type: DataTypes.TEXT, allowNull: true },

        // Birthday wishes, once a day at birthday_time
        birthday_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        birthday_time: { type: DataTypes.STRING(5), allowNull: false, defaultValue: '07:00' },
        birthday_template: { type: DataTypes.TEXT, allowNull: true },
        // Day the birthday messages last went out ('YYYY-MM-DD'), so they send once a day
        birthday_last_date: { type: DataTypes.DATEONLY, allowNull: true },

        // Event reminders to all members, event_lead_minutes before the start
        event_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        event_lead_minutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1440 },
        event_template: { type: DataTypes.TEXT, allowNull: true },
    })
    return notification_setting
}

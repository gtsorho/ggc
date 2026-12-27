// One row per follow-up SMS attempt, so a member is messaged once per
// absence streak (not again every service until they come back).
// attendanceSessionId = the most recent missed session when the alert fired.
module.exports = (sequelize, DataTypes) => {
    const absence_alert = sequelize.define('absence_alert', {
        missed: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        status: {
            type: DataTypes.ENUM('sent', 'failed', 'skipped'),
            allowNull: false
        },
        error: {
            type: DataTypes.STRING(500),
            allowNull: true
        },
    })
    return absence_alert
}

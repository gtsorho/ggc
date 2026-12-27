// One row per member per session.
// method: how they were identified — saved device, phone number lookup,
// new registration, or marked by an admin.
module.exports = (sequelize, DataTypes) => {
    const attendance = sequelize.define('attendance', {
        method: {
            type: DataTypes.ENUM('device', 'phone', 'new_member', 'manual'),
            allowNull: false,
            defaultValue: 'device'
        },
    }, {
        indexes: [
            { unique: true, fields: ['memberId', 'attendanceSessionId'] }
        ]
    })
    return attendance
}

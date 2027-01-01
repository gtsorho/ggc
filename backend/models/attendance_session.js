// A service/meeting members check in to. `code` is what the entrance QR code carries.
module.exports = (sequelize, DataTypes) => {
    const attendance_session = sequelize.define('attendance_session', {
        title: {
            type: DataTypes.STRING,
            allowNull: false
        },
        date: {
            type: DataTypes.DATEONLY,
            allowNull: false
        },
        code: {
            type: DataTypes.STRING(32),
            allowNull: false,
            unique: true
        },
        is_open: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true
        },
        // Extra check-in window (e.g. reopened the day after): accepts until this time
        open_until: {
            type: DataTypes.DATE,
            allowNull: true
        },
        // Set once the missed-services follow-up has run for this session
        followup_processed: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
    })
    return attendance_session
}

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
    })
    return attendance_session
}

// A browser/phone linked to a member. Only a SHA-256 hash of the device token
// is stored, so a database leak can't be used to impersonate devices.
module.exports = (sequelize, DataTypes) => {
    const device = sequelize.define('device', {
        token_hash: {
            type: DataTypes.STRING(64),
            allowNull: false,
            unique: true
        },
        user_agent: {
            type: DataTypes.STRING(512),
            allowNull: true
        },
        last_seen_at: {
            type: DataTypes.DATE,
            allowNull: true
        },
    })
    return device
}

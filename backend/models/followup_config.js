// Single-row settings for the "missed services" follow-up SMS.
module.exports = (sequelize, DataTypes) => {
    const followup_config = sequelize.define('followup_config', {
        enabled: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
        // Consecutive services missed before a member is messaged
        missed_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 3
        },
        last_run_at: {
            type: DataTypes.DATE,
            allowNull: true
        },
    })
    return followup_config
}

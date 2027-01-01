// One send of a scheduled message. The unique (schedule, run_key) index means
// an occurrence can only ever be claimed once, even after restarts.
module.exports = (sequelize, DataTypes) => {
    const scheduled_message_run = sequelize.define('scheduled_message_run', {
        // 'YYYY-MM-DD HH:MM' for scheduled runs, 'manual-<timestamp>' for "Send now"
        run_key: {
            type: DataTypes.STRING(40),
            allowNull: false
        },
        manual: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
        status: {
            type: DataTypes.ENUM('running', 'done', 'failed'),
            allowNull: false,
            defaultValue: 'running'
        },
        recipients: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        sent: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        failed: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        skipped: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        // First few failure reasons, or why the whole run failed
        error: {
            type: DataTypes.STRING(500),
            allowNull: true
        },
        finished_at: {
            type: DataTypes.DATE,
            allowNull: true
        }
    }, {
        indexes: [{ unique: true, fields: ['scheduledMessageId', 'run_key'] }]
    })
    return scheduled_message_run
}

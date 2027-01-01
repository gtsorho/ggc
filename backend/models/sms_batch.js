// One send action (a message to selected members, a schedule run, a tithe
// merge, a day's birthdays, an event reminder, a follow-up run).
// Each recipient's message and delivery status is an sms_message.
module.exports = (sequelize, DataTypes) => {
    const sms_batch = sequelize.define('sms_batch', {
        source: {
            type: DataTypes.ENUM('manual', 'scheduled', 'tithe', 'birthday', 'event', 'followup', 'retry'),
            allowNull: false,
            defaultValue: 'manual'
        },
        label: { type: DataTypes.STRING(150), allowNull: true },
        created_by: { type: DataTypes.STRING(100), allowNull: true },
        // Finished handing messages to the SMS provider
        finished_at: { type: DataTypes.DATE, allowNull: true }
    })
    return sms_batch
}

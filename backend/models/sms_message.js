// One SMS to one person, with its delivery status.
//   pending   - waiting to be handed to the provider
//   sent      - accepted by the provider (Arkesel), no delivery report yet
//   delivered - the phone received it (delivery report)
//   failed    - the provider refused it, or the network couldn't deliver it
//   skipped   - not sent: no phone, invalid phone, or a duplicate
module.exports = (sequelize, DataTypes) => {
    const sms_message = sequelize.define('sms_message', {
        name: { type: DataTypes.STRING(150), allowNull: true },
        phone: { type: DataTypes.STRING(30), allowNull: true },
        text: { type: DataTypes.TEXT, allowNull: false },
        status: {
            type: DataTypes.ENUM('pending', 'sent', 'delivered', 'failed', 'skipped'),
            allowNull: false,
            defaultValue: 'pending'
        },
        // The provider's message id, used to match delivery reports
        provider_id: { type: DataTypes.STRING(80), allowNull: true },
        // The provider's own status word, e.g. DELIVERED, UNDELIVERED, EXPIRED
        provider_status: { type: DataTypes.STRING(40), allowNull: true },
        error: { type: DataTypes.STRING(300), allowNull: true },
        status_at: { type: DataTypes.DATE, allowNull: true }
    }, {
        indexes: [{ fields: ['provider_id'] }, { fields: ['status'] }]
    })
    return sms_message
}

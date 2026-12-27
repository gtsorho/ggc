// Reusable SMS texts. body may contain variables like {first_name}
// (rendered by backend/utils/messageTemplate.js and the messaging component).
module.exports = (sequelize, DataTypes) => {
    const message_template = sequelize.define('message_template', {
        title: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
        body: {
            type: DataTypes.TEXT,
            allowNull: false
        },
    })
    return message_template
}

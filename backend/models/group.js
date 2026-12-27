// Departments, ministries and cells, managed in the app (admins and officers).
// Members store the group *name* in member.department / .ministry / .cell,
// so renaming a group also renames it on members (see groups controller).
// 'N/A' means "none" and is not stored here.
module.exports = (sequelize, DataTypes) => {
    const group = sequelize.define('group', {
        type: {
            type: DataTypes.ENUM('department', 'ministry', 'cell'),
            allowNull: false
        },
        name: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
    }, {
        indexes: [{ unique: true, fields: ['type', 'name'] }]
    })
    return group
}

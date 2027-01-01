module.exports = (sequelize, DataTypes) => {
    const member = sequelize.define('member', {
        name: {
            type: DataTypes.STRING,
            allowNull: false
        },
        phone: {
            type: DataTypes.STRING,
            allowNull:false,
        },
        phone_two: {
            type: DataTypes.STRING,
            allowNull:true,
        },
        location: {
            type: DataTypes.STRING,
            allowNull:false,
        },
        profession: {
            type: DataTypes.STRING,
            allowNull:true,
        },
        dob: {
            type: DataTypes.DATE,
            allowNull:true,
        },
        status: {
            type: DataTypes.ENUM('single', 'married', 'child'),
            allowNull:false,
            defaultValue:'single'
        },
        ministry: {
            type: DataTypes.STRING,
            allowNull:false,
            defaultValue:'youth'
        },
        department: {
            type: DataTypes.STRING,
            allowNull:false,
            defaultValue:'N/A'
        },
        cell: {
            type: DataTypes.STRING,
            allowNull:false,
            defaultValue:'N/A'
        },
        // Visitors are people who attend but haven't joined yet
        member_type: {
            type: DataTypes.ENUM('member', 'visitor'),
            allowNull: false,
            defaultValue: 'member',
        },
        // Optional extra details
        emergency_contact_name: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },
        emergency_contact_phone: {
            type: DataTypes.STRING(20),
            allowNull: true,
        },
        // When they joined the church (defaults to the day they were added)
        date_joined: {
            type: DataTypes.DATEONLY,
            allowNull: true,
        },
        // Role in church, e.g. Elder, Deacon, Usher
        portfolio: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },
        // Map pin for where the member lives (optional)
        latitude: {
            type: DataTypes.DECIMAL(9, 6),
            allowNull: true,
        },
        longitude: {
            type: DataTypes.DECIMAL(9, 6),
            allowNull: true,
        },
    })
    return member
}
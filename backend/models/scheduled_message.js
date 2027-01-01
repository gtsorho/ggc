// An SMS sent automatically on a schedule (weekly on chosen days, or once).
// The text is either a linked template (its current wording is used at send
// time) or the schedule's own `body`.
module.exports = (sequelize, DataTypes) => {
    const scheduled_message = sequelize.define('scheduled_message', {
        title: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
        enabled: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true
        },
        // Custom text, used when no template is linked
        body: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        // Who receives it
        audience: {
            type: DataTypes.ENUM('all', 'members', 'visitors', 'ministry', 'cell', 'department', 'birthdays', 'absentees', 'attendees_today'),
            allowNull: false,
            defaultValue: 'all'
        },
        // Group name for ministry/cell/department; number of services for absentees;
        // 'all' | 'member' | 'visitor' for attendees_today
        audience_value: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        schedule_type: {
            type: DataTypes.ENUM('weekly', 'once'),
            allowNull: false,
            defaultValue: 'weekly'
        },
        // Weekly: comma-separated weekdays, 0 = Sunday … 6 = Saturday
        days: {
            type: DataTypes.STRING(20),
            allowNull: true
        },
        // Once: the date to send
        run_date: {
            type: DataTypes.DATEONLY,
            allowNull: true
        },
        // 'HH:MM', server local time (set TZ=Africa/Accra)
        time: {
            type: DataTypes.STRING(5),
            allowNull: false,
            defaultValue: '17:00'
        },
        // 'YYYY-MM-DD HH:MM' of the last occurrence handled, so it never runs twice
        last_run_key: {
            type: DataTypes.STRING(16),
            allowNull: true
        },
        last_run_at: {
            type: DataTypes.DATE,
            allowNull: true
        },
        created_by: {
            type: DataTypes.STRING(100),
            allowNull: true
        }
    })
    return scheduled_message
}

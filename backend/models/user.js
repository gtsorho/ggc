module.exports = (sequelize, DataTypes) => {
    const user = sequelize.define('user', {
        username: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        password: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        // admin: full access. officer: people features only (members, map,
        // attendance, events, messaging) — no finance, dashboard or settings.
        // Existing users default to admin so nobody loses access on upgrade.
        role: {
          type: DataTypes.ENUM('admin', 'officer'),
          allowNull: false,
          defaultValue: 'admin',
        },
      });
    return user
}
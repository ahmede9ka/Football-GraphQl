const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const Club = sequelize.define('Club', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  apiId: { type: DataTypes.INTEGER, allowNull: true },
  name: { type: DataTypes.STRING, allowNull: false, unique: true },
  country: { type: DataTypes.STRING, allowNull: false },
  league: { type: DataTypes.STRING, allowNull: false },
  founded: { type: DataTypes.INTEGER },
  stadium: { type: DataTypes.STRING },
  logo: { type: DataTypes.STRING },
  createdBy: { type: DataTypes.INTEGER, allowNull: true },
}, { tableName: 'clubs', timestamps: true });

module.exports = Club;

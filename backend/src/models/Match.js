const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const Match = sequelize.define('Match', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  apiId: { type: DataTypes.INTEGER, allowNull: true, unique: true },
  homeClubId: { type: DataTypes.INTEGER, allowNull: false },
  awayClubId: { type: DataTypes.INTEGER, allowNull: false },
  homeScore: { type: DataTypes.INTEGER, defaultValue: 0 },
  awayScore: { type: DataTypes.INTEGER, defaultValue: 0 },
  date: { type: DataTypes.DATEONLY, allowNull: false },
  competition: { type: DataTypes.STRING, defaultValue: 'League' },
  status: { type: DataTypes.ENUM('Scheduled', 'Live', 'Finished'), defaultValue: 'Scheduled' },
  createdBy: { type: DataTypes.INTEGER, allowNull: true },
}, { tableName: 'matches', timestamps: true });

module.exports = Match;

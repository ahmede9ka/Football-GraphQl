const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const Player = sequelize.define('Player', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  apiId: { type: DataTypes.INTEGER, allowNull: true },
  name: { type: DataTypes.STRING, allowNull: false },
  position: { type: DataTypes.ENUM('Goalkeeper', 'Defender', 'Midfielder', 'Forward'), allowNull: false },
  nationality: { type: DataTypes.STRING, allowNull: false },
  age: { type: DataTypes.INTEGER },
  number: { type: DataTypes.INTEGER },
  goals: { type: DataTypes.INTEGER, defaultValue: 0 },
  assists: { type: DataTypes.INTEGER, defaultValue: 0 },
  clubId: { type: DataTypes.INTEGER, allowNull: true },
  createdBy: { type: DataTypes.INTEGER, allowNull: true },
}, { tableName: 'players', timestamps: true });

module.exports = Player;

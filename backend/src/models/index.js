const Club = require('./Club');
const Player = require('./Player');
const Match = require('./Match');
const User = require('./User');

// Associations
Club.hasMany(Player, { foreignKey: 'clubId', as: 'players' });
Player.belongsTo(Club, { foreignKey: 'clubId', as: 'club' });

Club.hasMany(Match, { foreignKey: 'homeClubId', as: 'homeMatches' });
Club.hasMany(Match, { foreignKey: 'awayClubId', as: 'awayMatches' });
Match.belongsTo(Club, { foreignKey: 'homeClubId', as: 'homeClub' });
Match.belongsTo(Club, { foreignKey: 'awayClubId', as: 'awayClub' });

User.hasMany(Club, { foreignKey: 'createdBy', as: 'clubs' });
User.hasMany(Player, { foreignKey: 'createdBy', as: 'players' });
User.hasMany(Match, { foreignKey: 'createdBy', as: 'matches' });
Club.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });
Player.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });
Match.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });

module.exports = { Club, Player, Match, User };

const sequelize = require('../../config/database');
const { Club, Player, Match, User } = require('../models');

async function seed() {
  await sequelize.sync({ force: true });
  console.log('✅ Database synced');

  // Admin user
  await User.create({ username: 'admin', password: 'admin123', role: 'admin' });
  console.log('✅ Admin user created (admin / admin123)');

  // Clubs
  const clubs = await Club.bulkCreate([
    { name: 'Real Madrid', country: 'Spain', league: 'La Liga', founded: 1902, stadium: 'Santiago Bernabéu' },
    { name: 'FC Barcelona', country: 'Spain', league: 'La Liga', founded: 1899, stadium: 'Camp Nou' },
    { name: 'Manchester City', country: 'England', league: 'Premier League', founded: 1880, stadium: 'Etihad Stadium' },
    { name: 'Liverpool FC', country: 'England', league: 'Premier League', founded: 1892, stadium: 'Anfield' },
    { name: 'Bayern Munich', country: 'Germany', league: 'Bundesliga', founded: 1900, stadium: 'Allianz Arena' },
    { name: 'Paris Saint-Germain', country: 'France', league: 'Ligue 1', founded: 1970, stadium: 'Parc des Princes' },
    { name: 'Juventus', country: 'Italy', league: 'Serie A', founded: 1897, stadium: 'Allianz Stadium' },
    { name: 'AC Milan', country: 'Italy', league: 'Serie A', founded: 1899, stadium: 'San Siro' },
    { name: 'Borussia Dortmund', country: 'Germany', league: 'Bundesliga', founded: 1909, stadium: 'Signal Iduna Park' },
    { name: 'Atlético Madrid', country: 'Spain', league: 'La Liga', founded: 1903, stadium: 'Metropolitano' },
  ]);
  console.log('✅ 10 clubs created');

  // Players
  const players = await Player.bulkCreate([
    // Real Madrid
    { name: 'Vinícius Júnior', position: 'Forward', nationality: 'Brazil', age: 24, number: 7, goals: 24, assists: 11, clubId: 1 },
    { name: 'Jude Bellingham', position: 'Midfielder', nationality: 'England', age: 21, number: 5, goals: 19, assists: 8, clubId: 1 },
    { name: 'Thibaut Courtois', position: 'Goalkeeper', nationality: 'Belgium', age: 32, number: 1, goals: 0, assists: 0, clubId: 1 },
    { name: 'Antonio Rüdiger', position: 'Defender', nationality: 'Germany', age: 31, number: 22, goals: 3, assists: 1, clubId: 1 },
    // Barcelona
    { name: 'Robert Lewandowski', position: 'Forward', nationality: 'Poland', age: 36, number: 9, goals: 26, assists: 7, clubId: 2 },
    { name: 'Pedri', position: 'Midfielder', nationality: 'Spain', age: 21, number: 8, goals: 7, assists: 10, clubId: 2 },
    { name: 'Lamine Yamal', position: 'Forward', nationality: 'Spain', age: 17, number: 19, goals: 10, assists: 12, clubId: 2 },
    // Man City
    { name: 'Erling Haaland', position: 'Forward', nationality: 'Norway', age: 24, number: 9, goals: 32, assists: 5, clubId: 3 },
    { name: 'Kevin De Bruyne', position: 'Midfielder', nationality: 'Belgium', age: 33, number: 17, goals: 7, assists: 18, clubId: 3 },
    { name: 'Phil Foden', position: 'Midfielder', nationality: 'England', age: 24, number: 47, goals: 14, assists: 9, clubId: 3 },
    // Liverpool
    { name: 'Mohamed Salah', position: 'Forward', nationality: 'Egypt', age: 32, number: 11, goals: 22, assists: 13, clubId: 4 },
    { name: 'Virgil van Dijk', position: 'Defender', nationality: 'Netherlands', age: 33, number: 4, goals: 4, assists: 2, clubId: 4 },
    // Bayern
    { name: 'Harry Kane', position: 'Forward', nationality: 'England', age: 31, number: 9, goals: 36, assists: 10, clubId: 5 },
    { name: 'Jamal Musiala', position: 'Midfielder', nationality: 'Germany', age: 21, number: 42, goals: 12, assists: 8, clubId: 5 },
    // PSG
    { name: 'Ousmane Dembélé', position: 'Forward', nationality: 'France', age: 27, number: 10, goals: 15, assists: 11, clubId: 6 },
    { name: 'Achraf Hakimi', position: 'Defender', nationality: 'Morocco', age: 26, number: 2, goals: 5, assists: 7, clubId: 6 },
    // Juventus
    { name: 'Dušan Vlahović', position: 'Forward', nationality: 'Serbia', age: 24, number: 9, goals: 16, assists: 4, clubId: 7 },
    // AC Milan
    { name: 'Rafael Leão', position: 'Forward', nationality: 'Portugal', age: 25, number: 10, goals: 13, assists: 9, clubId: 8 },
    // Dortmund
    { name: 'Karim Adeyemi', position: 'Forward', nationality: 'Germany', age: 22, number: 27, goals: 9, assists: 5, clubId: 9 },
    // Atletico
    { name: 'Antoine Griezmann', position: 'Forward', nationality: 'France', age: 33, number: 7, goals: 14, assists: 6, clubId: 10 },
  ]);
  console.log('✅ 20 players created');

  // Matches
  await Match.bulkCreate([
    { homeClubId: 1, awayClubId: 2, homeScore: 3, awayScore: 2, date: '2025-03-15', competition: 'La Liga', status: 'Finished' },
    { homeClubId: 3, awayClubId: 4, homeScore: 1, awayScore: 1, date: '2025-03-16', competition: 'Premier League', status: 'Finished' },
    { homeClubId: 5, awayClubId: 9, homeScore: 4, awayScore: 0, date: '2025-03-17', competition: 'Bundesliga', status: 'Finished' },
    { homeClubId: 6, awayClubId: 8, homeScore: 2, awayScore: 1, date: '2025-03-20', competition: 'Champions League', status: 'Finished' },
    { homeClubId: 7, awayClubId: 10, homeScore: 0, awayScore: 0, date: '2025-03-22', competition: 'Serie A', status: 'Finished' },
    { homeClubId: 2, awayClubId: 10, homeScore: 2, awayScore: 1, date: '2025-04-01', competition: 'La Liga', status: 'Finished' },
    { homeClubId: 4, awayClubId: 3, homeScore: 2, awayScore: 3, date: '2025-04-05', competition: 'Premier League', status: 'Finished' },
    { homeClubId: 1, awayClubId: 5, homeScore: 0, awayScore: 0, date: '2025-04-15', competition: 'Champions League', status: 'Scheduled' },
    { homeClubId: 2, awayClubId: 6, homeScore: 0, awayScore: 0, date: '2025-04-16', competition: 'Champions League', status: 'Scheduled' },
    { homeClubId: 8, awayClubId: 7, homeScore: 0, awayScore: 0, date: '2025-04-20', competition: 'Serie A', status: 'Scheduled' },
  ]);
  console.log('✅ 10 matches created');

  console.log('\n🎉 Seed complete! Start the server with: npm run dev');
  process.exit(0);
}

seed().catch((err) => { console.error('❌ Seed error:', err); process.exit(1); });

const { Op } = require('sequelize');
const jwt = require('jsonwebtoken');
const { PubSub, withFilter } = require('graphql-subscriptions');
const { Club, Player, Match, User } = require('../models');
const footballApi = require('../services/footballApi');

const pubsub = new PubSub();

// Events
const EVENTS = {
  PLAYER_CREATED: 'PLAYER_CREATED',
  PLAYER_UPDATED: 'PLAYER_UPDATED',
  PLAYER_DELETED: 'PLAYER_DELETED',
  MATCH_UPDATED: 'MATCH_UPDATED',
  CLUB_CREATED: 'CLUB_CREATED',
};

// Helper: pagination
function paginate({ page = 1, limit = 10 }) {
  const offset = (page - 1) * limit;
  return { offset, limit: Math.min(limit, 50) };
}

const ALLOWED_SORT_COLUMNS = {
  clubs:   new Set(['id', 'name', 'country', 'league', 'founded', 'createdAt']),
  players: new Set(['id', 'name', 'position', 'nationality', 'age', 'goals', 'assists', 'createdAt']),
  matches: new Set(['id', 'date', 'competition', 'status', 'homeScore', 'awayScore', 'createdAt']),
};

function sorting({ sortBy, sortOrder = 'ASC' }, entity) {
  if (!sortBy) return [];
  const allowed = ALLOWED_SORT_COLUMNS[entity];
  if (!allowed.has(sortBy)) throw new Error(`Invalid sortBy field: ${sortBy}`);
  const order = sortOrder === 'DESC' ? 'DESC' : 'ASC';
  return [[sortBy, order]];
}

// Helper: auth check — client tokens can read, but not mutate
function requireAuth(context) {
  if (!context.user || context.user.isClient) {
    throw new Error('Authentication required. Please log in with a user account.');
  }
}

// Helper: ownership check — admins bypass, users can only modify their own records
function requireOwnership(record, context) {
  if (context.user.role === 'admin') return;
  if (record.createdBy !== context.user.id) {
    throw new Error('Forbidden: you can only modify records you created.');
  }
}

const resolvers = {
  // ─── QUERIES ────────────────────────────────────────
  Query: {
    // Clubs
    clubs: async (_, { page = 1, limit = 10, search, sortBy, sortOrder }, context) => {
      const { offset, limit: lim } = paginate({ page, limit });
      const where = search ? { name: { [Op.like]: `%${search}%` } } : {};
      if (context.user && !context.user.isClient && context.user.role !== 'admin') {
        where[Op.or] = [{ createdBy: context.user.id }, { createdBy: null }];
      }
      const { count, rows } = await Club.findAndCountAll({
        where, offset, limit: lim,
        order: sorting({ sortBy: sortBy || 'name', sortOrder }, 'clubs'),
      });
      return { items: rows, total: count, page, totalPages: Math.ceil(count / lim) };
    },

    club: (_, { id }) => Club.findByPk(id, {
      include: [
        { model: Player, as: 'players' },
        { model: Match, as: 'homeMatches', include: [{ model: Club, as: 'homeClub' }, { model: Club, as: 'awayClub' }] },
        { model: Match, as: 'awayMatches', include: [{ model: Club, as: 'homeClub' }, { model: Club, as: 'awayClub' }] },
      ],
    }),

    // Players
    players: async (_, { page = 1, limit = 10, filter, sortBy, sortOrder }, context) => {
      const { offset, limit: lim } = paginate({ page, limit });
      const where = {};
      if (filter) {
        if (filter.position) where.position = filter.position;
        if (filter.nationality) where.nationality = { [Op.like]: `%${filter.nationality}%` };
        if (filter.clubId) where.clubId = filter.clubId;
        if (filter.minGoals) where.goals = { [Op.gte]: filter.minGoals };
      }
      if (context.user && !context.user.isClient && context.user.role !== 'admin') {
        where.createdBy = context.user.id;
      }
      const { count, rows } = await Player.findAndCountAll({
        where, offset, limit: lim,
        include: [{ model: Club, as: 'club' }],
        order: sorting({ sortBy: sortBy || 'name', sortOrder }, 'players'),
      });
      return { items: rows, total: count, page, totalPages: Math.ceil(count / lim) };
    },

    player: (_, { id }) => Player.findByPk(id, { include: [{ model: Club, as: 'club' }] }),

    // Matches
    matches: async (_, { page = 1, limit = 10, filter, sortBy, sortOrder }, context) => {
      const { offset, limit: lim } = paginate({ page, limit });
      const where = {};
      if (filter) {
        if (filter.clubId) where[Op.or] = [{ homeClubId: filter.clubId }, { awayClubId: filter.clubId }];
        if (filter.competition) where.competition = filter.competition;
        if (filter.status) where.status = filter.status;
        if (filter.dateFrom) where.date = { ...where.date, [Op.gte]: filter.dateFrom };
        if (filter.dateTo) where.date = { ...where.date, [Op.lte]: filter.dateTo };
      }
      if (context.user && !context.user.isClient && context.user.role !== 'admin') {
        where[Op.or] = [{ createdBy: context.user.id }, { createdBy: null }];
      }
      const { count, rows } = await Match.findAndCountAll({
        where, offset, limit: lim,
        include: [{ model: Club, as: 'homeClub' }, { model: Club, as: 'awayClub' }],
        order: sorting({ sortBy: sortBy || 'date', sortOrder: sortOrder || 'DESC' }, 'matches'),
      });
      return { items: rows, total: count, page, totalPages: Math.ceil(count / lim) };
    },

    match: (_, { id }) => Match.findByPk(id, {
      include: [{ model: Club, as: 'homeClub' }, { model: Club, as: 'awayClub' }],
    }),

    // Stats — fetch live from API then return updated rows from DB
    topScorers: async (_, { limit = 10, competition = 'PL' }) => {
      const CODES = footballApi.COMPETITION_NAMES;
      // Accept either a code (PL) or a full name (Premier League)
      const code = Object.keys(CODES).find(
        (k) => k === competition || CODES[k].toLowerCase() === competition.toLowerCase()
      ) || competition;

      try {
        const scorers = await footballApi.fetchTopScorers(code, limit);
        const playerApiIds = scorers.map((s) => s.playerApiId).filter(Boolean);
        // Bulk-update goals/assists for these players
        for (const s of scorers) {
          if (s.playerApiId) {
            await Player.update(
              { goals: s.goals, assists: s.assists },
              { where: { apiId: s.playerApiId } }
            );
          }
        }
        // Return in API order (by goals desc)
        if (playerApiIds.length) {
          const players = await Player.findAll({
            where: { apiId: playerApiIds },
            include: [{ model: Club, as: 'club' }],
          });
          // Preserve API ranking order
          const map = new Map(players.map((p) => [p.apiId, p]));
          return playerApiIds.map((id) => map.get(id)).filter(Boolean);
        }
      } catch (err) {
        console.warn(`[topScorers] API fetch failed, falling back to DB: ${err.message}`);
      }
      return Player.findAll({ order: [['goals', 'DESC']], limit, include: [{ model: Club, as: 'club' }] });
    },

    topAssisters: async (_, { limit = 10, competition = 'PL' }) => {
      const CODES = footballApi.COMPETITION_NAMES;
      const code = Object.keys(CODES).find(
        (k) => k === competition || CODES[k].toLowerCase() === competition.toLowerCase()
      ) || competition;

      try {
        const scorers = await footballApi.fetchTopScorers(code, limit);
        for (const s of scorers) {
          if (s.playerApiId) {
            await Player.update(
              { goals: s.goals, assists: s.assists },
              { where: { apiId: s.playerApiId } }
            );
          }
        }
        const sorted = [...scorers].sort((a, b) => b.assists - a.assists);
        const playerApiIds = sorted.map((s) => s.playerApiId).filter(Boolean);
        if (playerApiIds.length) {
          const players = await Player.findAll({
            where: { apiId: playerApiIds },
            include: [{ model: Club, as: 'club' }],
          });
          const map = new Map(players.map((p) => [p.apiId, p]));
          return playerApiIds.map((id) => map.get(id)).filter(Boolean);
        }
      } catch (err) {
        console.warn(`[topAssisters] API fetch failed, falling back to DB: ${err.message}`);
      }
      return Player.findAll({ order: [['assists', 'DESC']], limit, include: [{ model: Club, as: 'club' }] });
    },

    recentMatches: async (_, { days = 7, limit = 20 }) => {
      try {
        const apiMatches = await footballApi.fetchRecentMatches(days);
        // Build apiId→dbId map for clubs we know about
        const allClubs = await Club.findAll({ attributes: ['id', 'apiId'], where: { apiId: { [Op.not]: null } } });
        const clubMap = new Map(allClubs.map((c) => [c.apiId, c.id]));

        for (const m of apiMatches) {
          const homeClubId = clubMap.get(m.homeTeamApiId);
          const awayClubId = clubMap.get(m.awayTeamApiId);
          if (!homeClubId || !awayClubId || !m.date) continue;
          const existing = await Match.findOne({ where: { apiId: m.apiId } });
          if (existing) {
            await existing.update({ homeScore: m.homeScore, awayScore: m.awayScore, status: m.status });
          } else {
            await Match.create({ apiId: m.apiId, homeClubId, awayClubId, homeScore: m.homeScore, awayScore: m.awayScore, date: m.date, competition: m.competition, status: m.status });
          }
        }
      } catch (err) {
        console.warn(`[recentMatches] API fetch failed, falling back to DB: ${err.message}`);
      }

      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - days);
      return Match.findAll({
        where: { status: 'Finished', date: { [Op.gte]: cutoff.toISOString().slice(0, 10) } },
        order: [['date', 'DESC']],
        limit,
        include: [{ model: Club, as: 'homeClub' }, { model: Club, as: 'awayClub' }],
      });
    },

    // ── Live queries: fetch from API, never touch the DB ──────────────
    liveClubs: async (_, { competition = 'PL' }) => {
      const CODES = footballApi.COMPETITION_NAMES;
      const code = Object.keys(CODES).find(
        (k) => k === competition || CODES[k].toLowerCase() === competition.toLowerCase()
      ) || competition;
      try {
        return await footballApi.fetchCompetitionTeams(code);
      } catch (err) {
        console.warn(`[liveClubs] API fetch failed: ${err.message}`);
        return [];
      }
    },

    liveCompetitionMatches: async (_, { competition = 'PL' }) => {
      const CODES = footballApi.COMPETITION_NAMES;
      const code = Object.keys(CODES).find(
        (k) => k === competition || CODES[k].toLowerCase() === competition.toLowerCase()
      ) || competition;
      try {
        return await footballApi.fetchCompetitionMatches(code);
      } catch (err) {
        console.warn(`[liveCompetitionMatches] API fetch failed: ${err.message}`);
        return [];
      }
    },

    liveRecentMatches: async (_, { days = 7, limit = 20 }) => {
      try {
        const matches = await footballApi.fetchRecentMatches(days);
        return matches.slice(0, limit || 20).map((m) => ({
          apiId: m.apiId,
          homeTeam: m.homeTeamName,
          awayTeam: m.awayTeamName,
          homeTeamLogo: m.homeTeamLogo,
          awayTeamLogo: m.awayTeamLogo,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          date: m.date,
          competition: m.competition,
          status: m.status,
        }));
      } catch (err) {
        console.warn(`[liveRecentMatches] API fetch failed: ${err.message}`);
        return [];
      }
    },

    liveStandings: async (_, { competition }) => {
      const CODES = footballApi.COMPETITION_NAMES;
      const code = Object.keys(CODES).find(
        (k) => k === competition || CODES[k].toLowerCase() === competition.toLowerCase()
      ) || competition;
      try { return await footballApi.fetchStandings(code); }
      catch (err) { console.warn(`[liveStandings] ${err.message}`); return []; }
    },

    liveCompetitionInfo: async (_, { competition }) => {
      const CODES = footballApi.COMPETITION_NAMES;
      const code = Object.keys(CODES).find(
        (k) => k === competition || CODES[k].toLowerCase() === competition.toLowerCase()
      ) || competition;
      try { return await footballApi.fetchCompetitionInfo(code); }
      catch (err) { console.warn(`[liveCompetitionInfo] ${err.message}`); return null; }
    },

    liveMatchday: async (_, { competition, matchday }) => {
      const CODES = footballApi.COMPETITION_NAMES;
      const code = Object.keys(CODES).find(
        (k) => k === competition || CODES[k].toLowerCase() === competition.toLowerCase()
      ) || competition;
      try { return await footballApi.fetchMatchday(code, matchday); }
      catch (err) { console.warn(`[liveMatchday] ${err.message}`); return []; }
    },

    liveTeamMatches: async (_, { teamId, limit = 20 }) => {
      try { return await footballApi.fetchTeamMatches(teamId, limit); }
      catch (err) { console.warn(`[liveTeamMatches] ${err.message}`); return []; }
    },

    livePlayerDetail: async (_, { playerId }) => {
      try { return await footballApi.fetchPlayerDetail(playerId); }
      catch (err) { console.warn(`[livePlayerDetail] ${err.message}`); return null; }
    },

    liveTopScorers: async (_, { competition = 'PL', limit = 10 }) => {
      const CODES = footballApi.COMPETITION_NAMES;
      const code = Object.keys(CODES).find(
        (k) => k === competition || CODES[k].toLowerCase() === competition.toLowerCase()
      ) || competition;
      try {
        const scorers = await footballApi.fetchTopScorers(code, limit);
        return scorers.map((s) => ({
          apiId: s.playerApiId,
          name: s.playerName,
          teamName: s.teamName,
          teamLogo: s.teamLogo,
          goals: s.goals,
          assists: s.assists,
        }));
      } catch (err) {
        console.warn(`[liveTopScorers] API fetch failed: ${err.message}`);
        return [];
      }
    },
  },

  // ─── MUTATIONS ──────────────────────────────────────
  Mutation: {
    // Auth
    clientToken: (_, { clientId, clientSecret }) => {
      if (
        clientId !== process.env.CLIENT_ID ||
        clientSecret !== process.env.CLIENT_SECRET
      ) {
        throw new Error('Invalid client credentials');
      }
      return jwt.sign(
        { type: 'client', clientId },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '7d' }
      );
    },

    register: async (_, { username, password }) => {
      const user = await User.create({ username, password });
      const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn: process.env.JWT_EXPIRES_IN || '24h',
      });
      return { token, user };
    },

    login: async (_, { username, password }) => {
      const user = await User.findOne({ where: { username } });
      if (!user || !(await user.validatePassword(password))) {
        throw new Error('Invalid credentials');
      }
      const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn: process.env.JWT_EXPIRES_IN || '24h',
      });
      return { token, user };
    },

    // Clubs (protected)
    createClub: async (_, { input }, context) => {
      requireAuth(context);
      const club = await Club.create({ ...input, createdBy: context.user.id });
      pubsub.publish(EVENTS.CLUB_CREATED, { clubCreated: club });
      return club;
    },
    updateClub: async (_, { id, input }, context) => {
      requireAuth(context);
      const club = await Club.findByPk(id);
      if (!club) throw new Error('Club not found');
      requireOwnership(club, context);
      await club.update(input);
      return club;
    },
    deleteClub: async (_, { id }, context) => {
      requireAuth(context);
      const club = await Club.findByPk(id);
      if (!club) throw new Error('Club not found');
      requireOwnership(club, context);
      await club.destroy();
      return true;
    },

    // Players (protected)
    createPlayer: async (_, { input }, context) => {
      requireAuth(context);
      const player = await Player.create({ ...input, createdBy: context.user.id });
      const full = await Player.findByPk(player.id, { include: [{ model: Club, as: 'club' }] });
      pubsub.publish(EVENTS.PLAYER_CREATED, { playerCreated: full });
      return full;
    },
    updatePlayer: async (_, { id, input }, context) => {
      requireAuth(context);
      const player = await Player.findByPk(id);
      if (!player) throw new Error('Player not found');
      requireOwnership(player, context);
      await player.update(input);
      const full = await Player.findByPk(id, { include: [{ model: Club, as: 'club' }] });
      pubsub.publish(EVENTS.PLAYER_UPDATED, { playerUpdated: full });
      return full;
    },
    deletePlayer: async (_, { id }, context) => {
      requireAuth(context);
      const player = await Player.findByPk(id);
      if (!player) throw new Error('Player not found');
      requireOwnership(player, context);
      const ownerId = player.createdBy;
      await player.destroy();
      pubsub.publish(EVENTS.PLAYER_DELETED, { playerDeleted: id, createdBy: ownerId });
      return true;
    },

    // Matches (protected)
    createMatch: async (_, { input }, context) => {
      requireAuth(context);
      const match = await Match.create({ ...input, createdBy: context.user.id });
      return Match.findByPk(match.id, {
        include: [{ model: Club, as: 'homeClub' }, { model: Club, as: 'awayClub' }],
      });
    },
    updateMatch: async (_, { id, input }, context) => {
      requireAuth(context);
      const match = await Match.findByPk(id);
      if (!match) throw new Error('Match not found');
      requireOwnership(match, context);
      await match.update(input);
      const full = await Match.findByPk(id, {
        include: [{ model: Club, as: 'homeClub' }, { model: Club, as: 'awayClub' }],
      });
      pubsub.publish(EVENTS.MATCH_UPDATED, { matchUpdated: full });
      return full;
    },
    deleteMatch: async (_, { id }, context) => {
      requireAuth(context);
      const match = await Match.findByPk(id);
      if (!match) throw new Error('Match not found');
      requireOwnership(match, context);
      await match.destroy();
      return true;
    },

    syncFromApi: async (_, __, context) => {
      requireAuth(context);

      let clubsCount = 0;
      let playersCount = 0;
      let matchesCount = 0;

      // Helper: find-by-apiId then create or update (MySQL-safe, no upsert returning issues)
      async function syncClub(team) {
        let club = await Club.findOne({ where: { apiId: team.apiId } });
        if (club) {
          await club.update({ name: team.name, country: team.country, league: team.league, founded: team.founded, stadium: team.stadium, logo: team.logo });
        } else {
          // Try matching by name in case a seeded row exists without apiId
          club = await Club.findOne({ where: { name: team.name } });
          if (club) {
            await club.update({ apiId: team.apiId, country: team.country, league: team.league, founded: team.founded, stadium: team.stadium, logo: team.logo });
          } else {
            club = await Club.create({ apiId: team.apiId, name: team.name, country: team.country, league: team.league, founded: team.founded, stadium: team.stadium, logo: team.logo });
          }
        }
        return club.id;
      }

      async function syncMatch(m, homeClubId, awayClubId) {
        let match = m.apiId ? await Match.findOne({ where: { apiId: m.apiId } }) : null;
        if (match) {
          await match.update({ homeScore: m.homeScore, awayScore: m.awayScore, status: m.status });
        } else {
          await Match.create({ apiId: m.apiId, homeClubId, awayClubId, homeScore: m.homeScore, awayScore: m.awayScore, date: m.date, competition: m.competition, status: m.status });
        }
      }

      // 1. Sync clubs + players (squad is embedded in each team response)
      const apiTeams = await footballApi.fetchAllTeams();
      const clubApiIdToDbId = {};

      for (const team of apiTeams) {
        try {
          const dbId = await syncClub(team);
          clubApiIdToDbId[team.apiId] = dbId;
          clubsCount++;

          for (const p of (team.squad || [])) {
            try {
              let player = p.apiId ? await Player.findOne({ where: { apiId: p.apiId } }) : null;
              if (player) {
                await player.update({ name: p.name, position: p.position, nationality: p.nationality, age: p.age, number: p.number, clubId: dbId });
              } else {
                await Player.create({ apiId: p.apiId, name: p.name, position: p.position, nationality: p.nationality, age: p.age, number: p.number, goals: 0, assists: 0, clubId: dbId });
              }
              playersCount++;
            } catch (err) {
              console.warn(`[syncFromApi] Could not sync player "${p.name}": ${err.message}`);
            }
          }
        } catch (err) {
          console.warn(`[syncFromApi] Could not sync club "${team.name}": ${err.message}`);
        }
      }

      // 2. Sync matches per competition
      for (const code of footballApi.COMPETITIONS) {
        try {
          const apiMatches = await footballApi.fetchMatchesByCompetition(code);
          for (const m of apiMatches) {
            const homeClubId = clubApiIdToDbId[m.homeTeamApiId];
            const awayClubId = clubApiIdToDbId[m.awayTeamApiId];
            if (!homeClubId || !awayClubId || !m.date) continue;
            try {
              await syncMatch(m, homeClubId, awayClubId);
              matchesCount++;
            } catch (err) {
              console.warn(`[syncFromApi] Could not sync match ${m.apiId}: ${err.message}`);
            }
          }
        } catch (err) {
          console.warn(`[syncFromApi] Could not fetch matches for "${code}": ${err.message}`);
        }
      }

      return {
        clubs: clubsCount,
        players: playersCount,
        matches: matchesCount,
        message: `Synced ${clubsCount} clubs, ${playersCount} players, ${matchesCount} matches from football-data.org`,
      };
    },
  },

  // ─── SUBSCRIPTIONS ──────────────────────────────────
  Subscription: {
    playerCreated: {
      subscribe: withFilter(
        () => pubsub.asyncIterator([EVENTS.PLAYER_CREATED]),
        (payload, _, context) => {
          if (context.user?.role === 'admin') return true;
          return payload.playerCreated.createdBy === context.user?.id;
        }
      ),
    },
    playerUpdated: {
      subscribe: withFilter(
        () => pubsub.asyncIterator([EVENTS.PLAYER_UPDATED]),
        (payload, _, context) => {
          if (context.user?.role === 'admin') return true;
          return payload.playerUpdated.createdBy === context.user?.id;
        }
      ),
    },
    playerDeleted: {
      subscribe: withFilter(
        () => pubsub.asyncIterator([EVENTS.PLAYER_DELETED]),
        (payload, _, context) => {
          if (context.user?.role === 'admin') return true;
          return payload.createdBy === context.user?.id;
        }
      ),
    },
    matchUpdated: {
      subscribe: withFilter(
        () => pubsub.asyncIterator([EVENTS.MATCH_UPDATED]),
        (payload, _, context) => {
          if (context.user?.role === 'admin') return true;
          return payload.matchUpdated.createdBy === context.user?.id;
        }
      ),
    },
    clubCreated: {
      subscribe: withFilter(
        () => pubsub.asyncIterator([EVENTS.CLUB_CREATED]),
        (payload, _, context) => {
          if (context.user?.role === 'admin') return true;
          return payload.clubCreated.createdBy === context.user?.id;
        }
      ),
    },
  },

  // ─── FIELD RESOLVERS ────────────────────────────────
  Club: {
    players: (club) => Player.findAll({ where: { clubId: club.id } }),
    creator: (club) => club.creator || (club.createdBy ? User.findByPk(club.createdBy) : null),
  },
  Player: {
    club: (player) => player.club || Club.findByPk(player.clubId),
    creator: (player) => player.creator || (player.createdBy ? User.findByPk(player.createdBy) : null),
  },
  Match: {
    homeClub: (match) => match.homeClub || Club.findByPk(match.homeClubId),
    awayClub: (match) => match.awayClub || Club.findByPk(match.awayClubId),
    creator: (match) => match.creator || (match.createdBy ? User.findByPk(match.createdBy) : null),
  },
};

module.exports = resolvers;

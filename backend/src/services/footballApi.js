const fetch = require('node-fetch');

const BASE_URL = 'https://api.football-data.org/v4';

const headers = {
  'X-Auth-Token': process.env.FOOTBALL_API_KEY,
};

// Competitions available on the free tier
const COMPETITIONS = ['PL', 'BL1', 'SA', 'PD', 'FL1', 'CL'];

const COMPETITION_NAMES = {
  PL: 'Premier League',
  BL1: 'Bundesliga',
  SA: 'Serie A',
  PD: 'La Liga',
  FL1: 'Ligue 1',
  CL: 'Champions League',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiFetch(path) {
  const res = await fetch(`${BASE_URL}${path}`, { headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`football-data.org ${res.status}: ${text}`);
  }
  return res.json();
}

// Free tier: 10 req/min → wait 7s between calls to stay safe
async function apiFetchSafe(path) {
  await sleep(7000);
  return apiFetch(path);
}

// Map API position strings to our enum
function mapPosition(pos) {
  if (!pos) return 'Midfielder';
  const p = pos.toLowerCase();
  if (p === 'goalkeeper') return 'Goalkeeper';
  if (p === 'defence' || p === 'defender') return 'Defender';
  if (p === 'offence' || p === 'forward' || p === 'attack') return 'Forward';
  return 'Midfielder';
}

// Map API match status to our enum
function mapStatus(status) {
  if (!status) return 'Scheduled';
  const s = status.toUpperCase();
  if (s === 'FINISHED') return 'Finished';
  if (s === 'IN_PLAY' || s === 'PAUSED' || s === 'HALFTIME') return 'Live';
  return 'Scheduled';
}

// Fetch all teams (with embedded squads) from multiple competitions and deduplicate.
// Uses 7s delay between calls to respect the free tier rate limit (10 req/min).
exports.fetchAllTeams = async () => {
  const seen = new Set();
  const teams = [];

  for (const code of COMPETITIONS) {
    try {
      const data = await apiFetchSafe(`/competitions/${code}/teams`);
      for (const t of (data.teams || [])) {
        if (!seen.has(t.id)) {
          seen.add(t.id);
          const squad = (t.squad || []).map((p) => {
            const birth = p.dateOfBirth ? new Date(p.dateOfBirth) : null;
            const age = birth ? Math.floor((Date.now() - birth) / (365.25 * 24 * 3600 * 1000)) : null;
            return {
              apiId: p.id,
              name: p.name,
              position: mapPosition(p.position),
              nationality: p.nationality || 'Unknown',
              age,
              number: p.shirtNumber || null,
            };
          });
          teams.push({
            apiId: t.id,
            name: t.name,
            country: t.area?.name || 'Unknown',
            league: COMPETITION_NAMES[code] || code,
            founded: t.founded || null,
            stadium: t.venue || null,
            logo: t.crest || null,
            squad,
          });
        }
      }
    } catch (err) {
      console.warn(`[footballApi] Skipping competition ${code}: ${err.message}`);
    }
  }
  return teams;
};

// Fetch recent + upcoming matches for a competition.
exports.fetchMatchesByCompetition = async (code) => {
  const data = await apiFetchSafe(`/competitions/${code}/matches`);
  return (data.matches || []).map((m) => ({
    apiId: m.id,
    homeTeamApiId: m.homeTeam?.id,
    awayTeamApiId: m.awayTeam?.id,
    homeTeamName: m.homeTeam?.name || '',
    awayTeamName: m.awayTeam?.name || '',
    homeTeamLogo: m.homeTeam?.crest || null,
    awayTeamLogo: m.awayTeam?.crest || null,
    homeScore: m.score?.fullTime?.home ?? 0,
    awayScore: m.score?.fullTime?.away ?? 0,
    date: m.utcDate ? m.utcDate.slice(0, 10) : null,
    competition: COMPETITION_NAMES[code] || code,
    status: mapStatus(m.status),
  }));
};

// Fetch top scorers for a competition (live stats from API).
exports.fetchTopScorers = async (code = 'PL', limit = 10) => {
  const data = await apiFetch(`/competitions/${code}/scorers?limit=${limit}`);
  return (data.scorers || []).map((s) => ({
    playerApiId: s.player?.id,
    playerName: s.player?.name || null,
    teamApiId: s.team?.id,
    teamName: s.team?.name || null,
    teamLogo: s.team?.crest || null,
    goals: s.goals ?? 0,
    assists: s.assists ?? 0,
    penalties: s.penalties ?? 0,
  }));
};

// Fetch recently finished matches across all accessible competitions (last N days).
exports.fetchRecentMatches = async (days = 7) => {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - days);
  const fmt = (d) => d.toISOString().slice(0, 10);
  const data = await apiFetch(`/matches?dateFrom=${fmt(from)}&dateTo=${fmt(to)}&status=FINISHED`);
  return (data.matches || []).map((m) => ({
    apiId: m.id,
    homeTeamApiId: m.homeTeam?.id,
    awayTeamApiId: m.awayTeam?.id,
    homeTeamName: m.homeTeam?.name || '',
    awayTeamName: m.awayTeam?.name || '',
    homeTeamLogo: m.homeTeam?.crest || null,
    awayTeamLogo: m.awayTeam?.crest || null,
    homeScore: m.score?.fullTime?.home ?? 0,
    awayScore: m.score?.fullTime?.away ?? 0,
    date: m.utcDate ? m.utcDate.slice(0, 10) : null,
    competition: m.competition?.name || 'Unknown',
    status: 'Finished',
  }));
};

// Fetch teams for a single competition without the 7-second rate-limit delay.
// Used for live display; does NOT persist anything to the database.
exports.fetchCompetitionTeams = async (code = 'PL') => {
  const data = await apiFetch(`/competitions/${code}/teams`);
  return (data.teams || []).map((t) => {
    const squad = (t.squad || []).map((p) => {
      const birth = p.dateOfBirth ? new Date(p.dateOfBirth) : null;
      const age = birth ? Math.floor((Date.now() - birth) / (365.25 * 24 * 3600 * 1000)) : null;
      return {
        apiId: p.id,
        name: p.name,
        position: mapPosition(p.position),
        nationality: p.nationality || 'Unknown',
        age,
        number: p.shirtNumber || null,
      };
    });
    return {
      apiId: t.id,
      name: t.name,
      country: t.area?.name || 'Unknown',
      league: COMPETITION_NAMES[code] || code,
      founded: t.founded || null,
      stadium: t.venue || null,
      logo: t.crest || null,
      squad,
    };
  });
};

// Fetch matches for a single competition without the 7s rate-limit delay.
// Used for live display; does NOT persist anything to the database.
exports.fetchCompetitionMatches = async (code = 'PL') => {
  const data = await apiFetch(`/competitions/${code}/matches`);
  return (data.matches || []).map((m) => ({
    apiId: m.id,
    homeTeam: m.homeTeam?.name || '',
    awayTeam: m.awayTeam?.name || '',
    homeTeamLogo: m.homeTeam?.crest || null,
    awayTeamLogo: m.awayTeam?.crest || null,
    homeScore: m.score?.fullTime?.home ?? 0,
    awayScore: m.score?.fullTime?.away ?? 0,
    date: m.utcDate ? m.utcDate.slice(0, 10) : null,
    competition: COMPETITION_NAMES[code] || code,
    status: mapStatus(m.status),
  }));
};

// Fetch league standings for a competition.
exports.fetchStandings = async (code = 'PL') => {
  const data = await apiFetch(`/competitions/${code}/standings`);
  return (data.standings || []).map((group) => ({
    type: group.type || 'TOTAL',
    group: group.group || null,
    table: (group.table || []).map((row) => ({
      position: row.position,
      teamApiId: row.team?.id || null,
      teamName: row.team?.name || '',
      teamLogo: row.team?.crest || null,
      playedGames: row.playedGames ?? 0,
      won: row.won ?? 0,
      draw: row.draw ?? 0,
      lost: row.lost ?? 0,
      points: row.points ?? 0,
      goalsFor: row.goalsFor ?? 0,
      goalsAgainst: row.goalsAgainst ?? 0,
      goalDifference: row.goalDifference ?? 0,
      form: row.form || null,
    })),
  }));
};

// Fetch competition metadata (current matchday, season dates).
exports.fetchCompetitionInfo = async (code = 'PL') => {
  const data = await apiFetch(`/competitions/${code}`);
  return {
    code: data.code,
    name: data.name,
    currentMatchday: data.currentSeason?.currentMatchday || null,
    seasonStart: data.currentSeason?.startDate || null,
    seasonEnd: data.currentSeason?.endDate || null,
  };
};

// Fetch all matches for a specific matchday within a competition.
exports.fetchMatchday = async (code = 'PL', matchday) => {
  const data = await apiFetch(`/competitions/${code}/matches?matchday=${matchday}`);
  return (data.matches || []).map((m) => ({
    apiId: m.id,
    homeTeam: m.homeTeam?.name || '',
    awayTeam: m.awayTeam?.name || '',
    homeTeamLogo: m.homeTeam?.crest || null,
    awayTeamLogo: m.awayTeam?.crest || null,
    homeScore: m.score?.fullTime?.home ?? null,
    awayScore: m.score?.fullTime?.away ?? null,
    date: m.utcDate ? m.utcDate.slice(0, 10) : null,
    competition: COMPETITION_NAMES[code] || code,
    status: mapStatus(m.status),
  }));
};

// Fetch recent and upcoming matches for a specific team.
exports.fetchTeamMatches = async (teamId, limit = 20) => {
  const data = await apiFetch(`/teams/${teamId}/matches?limit=${limit}`);
  return (data.matches || []).map((m) => ({
    apiId: m.id,
    homeTeam: m.homeTeam?.name || '',
    awayTeam: m.awayTeam?.name || '',
    homeTeamLogo: m.homeTeam?.crest || null,
    awayTeamLogo: m.awayTeam?.crest || null,
    homeScore: m.score?.fullTime?.home ?? null,
    awayScore: m.score?.fullTime?.away ?? null,
    date: m.utcDate ? m.utcDate.slice(0, 10) : null,
    competition: m.competition?.name || '',
    status: mapStatus(m.status),
  }));
};

// Fetch detailed profile for a single player/person.
exports.fetchPlayerDetail = async (playerId) => {
  const data = await apiFetch(`/persons/${playerId}`);
  return {
    apiId: data.id,
    name: data.name,
    firstName: data.firstName || null,
    lastName: data.lastName || null,
    dateOfBirth: data.dateOfBirth || null,
    nationality: data.nationality || null,
    position: mapPosition(data.position),
    shirtNumber: data.shirtNumber || null,
    currentTeamName: data.currentTeam?.name || null,
    currentTeamLogo: data.currentTeam?.crest || null,
  };
};

exports.COMPETITIONS = COMPETITIONS;
exports.COMPETITION_NAMES = COMPETITION_NAMES;

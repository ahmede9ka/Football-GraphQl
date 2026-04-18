const gql = require('graphql-tag');

const typeDefs = gql`
  # ─── TYPES ───────────────────────────────────────────

  type Club {
    id: ID!
    apiId: Int
    name: String!
    country: String!
    league: String!
    founded: Int
    stadium: String
    logo: String
    players: [Player!]
    homeMatches: [Match!]
    awayMatches: [Match!]
    creator: User
    createdAt: String
  }

  type Player {
    id: ID!
    name: String!
    position: Position!
    nationality: String!
    age: Int
    number: Int
    goals: Int
    assists: Int
    club: Club
    clubId: Int
    creator: User
    createdAt: String
  }

  type Match {
    id: ID!
    homeClub: Club!
    awayClub: Club!
    homeScore: Int
    awayScore: Int
    date: String!
    competition: String
    status: MatchStatus!
    creator: User
    createdAt: String
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type User {
    id: ID!
    username: String!
    role: String!
  }

  # ─── ENUMS ──────────────────────────────────────────

  enum Position {
    Goalkeeper
    Defender
    Midfielder
    Forward
  }

  enum MatchStatus {
    Scheduled
    Live
    Finished
  }

  enum SortOrder {
    ASC
    DESC
  }

  # ─── INPUTS ─────────────────────────────────────────

  input ClubInput {
    name: String!
    country: String!
    league: String!
    founded: Int
    stadium: String
    logo: String
  }

  input PlayerInput {
    name: String!
    position: Position!
    nationality: String!
    age: Int
    number: Int
    goals: Int
    assists: Int
    clubId: Int
  }

  input MatchInput {
    homeClubId: Int!
    awayClubId: Int!
    homeScore: Int
    awayScore: Int
    date: String!
    competition: String
    status: MatchStatus
  }

  input UpdateClubInput {
    name: String
    country: String
    league: String
    founded: Int
    stadium: String
    logo: String
  }

  input UpdatePlayerInput {
    name: String
    position: Position
    nationality: String
    age: Int
    number: Int
    goals: Int
    assists: Int
    clubId: Int
  }

  input UpdateMatchInput {
    homeClubId: Int
    awayClubId: Int
    homeScore: Int
    awayScore: Int
    date: String
    competition: String
    status: MatchStatus
  }

  input PlayerFilter {
    position: Position
    nationality: String
    clubId: Int
    minGoals: Int
  }

  input MatchFilter {
    clubId: Int
    competition: String
    status: MatchStatus
    dateFrom: String
    dateTo: String
  }

  type SyncResult {
    clubs: Int!
    players: Int!
    matches: Int!
    message: String!
  }

  # ─── LIVE API TYPES (never stored in DB) ────────────────

  type LivePlayer {
    apiId: Int
    name: String!
    position: String
    nationality: String
    age: Int
    number: Int
  }

  type LiveClub {
    apiId: Int
    name: String!
    country: String
    league: String
    founded: Int
    stadium: String
    logo: String
    squad: [LivePlayer!]
  }

  type LiveMatch {
    apiId: Int
    homeTeam: String!
    awayTeam: String!
    homeTeamLogo: String
    awayTeamLogo: String
    homeScore: Int
    awayScore: Int
    date: String
    competition: String
    status: String
  }

  type LiveScorer {
    apiId: Int
    name: String
    teamName: String
    teamLogo: String
    goals: Int
    assists: Int
  }

  type StandingRow {
    position: Int!
    teamApiId: Int
    teamName: String!
    teamLogo: String
    playedGames: Int
    won: Int
    draw: Int
    lost: Int
    points: Int
    goalsFor: Int
    goalsAgainst: Int
    goalDifference: Int
    form: String
  }

  type StandingGroup {
    type: String
    group: String
    table: [StandingRow!]!
  }

  type CompetitionInfo {
    code: String
    name: String
    currentMatchday: Int
    seasonStart: String
    seasonEnd: String
  }

  type PlayerDetail {
    apiId: Int
    name: String
    firstName: String
    lastName: String
    dateOfBirth: String
    nationality: String
    position: String
    shirtNumber: Int
    currentTeamName: String
    currentTeamLogo: String
  }

  # ─── PAGINATION ─────────────────────────────────────

  type PaginatedPlayers {
    items: [Player!]!
    total: Int!
    page: Int!
    totalPages: Int!
  }

  type PaginatedClubs {
    items: [Club!]!
    total: Int!
    page: Int!
    totalPages: Int!
  }

  type PaginatedMatches {
    items: [Match!]!
    total: Int!
    page: Int!
    totalPages: Int!
  }

  # ─── QUERIES ────────────────────────────────────────

  type Query {
    # Clubs
    clubs(page: Int, limit: Int, search: String, sortBy: String, sortOrder: SortOrder): PaginatedClubs!
    club(id: ID!): Club

    # Players
    players(page: Int, limit: Int, filter: PlayerFilter, sortBy: String, sortOrder: SortOrder): PaginatedPlayers!
    player(id: ID!): Player

    # Matches
    matches(page: Int, limit: Int, filter: MatchFilter, sortBy: String, sortOrder: SortOrder): PaginatedMatches!
    match(id: ID!): Match

    # Stats (live from API, updates DB)
    topScorers(limit: Int, competition: String): [Player!]!
    topAssisters(limit: Int, competition: String): [Player!]!
    recentMatches(days: Int, limit: Int): [Match!]!

    # Live from API — never touches the database
    liveClubs(competition: String): [LiveClub!]!
    liveRecentMatches(days: Int, limit: Int): [LiveMatch!]!
    liveCompetitionMatches(competition: String!): [LiveMatch!]!
    liveTopScorers(competition: String, limit: Int): [LiveScorer!]!
    liveStandings(competition: String!): [StandingGroup!]!
    liveCompetitionInfo(competition: String!): CompetitionInfo
    liveMatchday(competition: String!, matchday: Int!): [LiveMatch!]!
    liveTeamMatches(teamId: Int!, limit: Int): [LiveMatch!]!
    livePlayerDetail(playerId: Int!): PlayerDetail
  }

  # ─── MUTATIONS ──────────────────────────────────────

  type Mutation {
    # Auth
    clientToken(clientId: String!, clientSecret: String!): String!
    register(username: String!, password: String!): AuthPayload!
    login(username: String!, password: String!): AuthPayload!

    # Clubs
    createClub(input: ClubInput!): Club!
    updateClub(id: ID!, input: UpdateClubInput!): Club!
    deleteClub(id: ID!): Boolean!

    # Players
    createPlayer(input: PlayerInput!): Player!
    updatePlayer(id: ID!, input: UpdatePlayerInput!): Player!
    deletePlayer(id: ID!): Boolean!

    # Matches
    createMatch(input: MatchInput!): Match!
    updateMatch(id: ID!, input: UpdateMatchInput!): Match!
    deleteMatch(id: ID!): Boolean!

    # Real API sync (requires auth)
    syncFromApi: SyncResult!
  }

  # ─── SUBSCRIPTIONS ─────────────────────────────────

  type Subscription {
    playerCreated: Player!
    playerUpdated: Player!
    playerDeleted: ID!
    matchUpdated: Match!
    clubCreated: Club!
  }
`;

module.exports = typeDefs;

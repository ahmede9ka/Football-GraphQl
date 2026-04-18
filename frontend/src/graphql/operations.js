import { gql } from '@apollo/client';

// ─── LIVE API QUERIES ─────────────────────────────────

export const GET_LIVE_CLUBS = gql`
  query GetLiveClubs($competition: String) {
    liveClubs(competition: $competition) {
      apiId name country league founded stadium logo
      squad { apiId name position nationality age number }
    }
  }
`;

export const GET_LIVE_COMPETITION_MATCHES = gql`
  query GetLiveCompetitionMatches($competition: String!) {
    liveCompetitionMatches(competition: $competition) {
      apiId homeTeam awayTeam homeTeamLogo awayTeamLogo
      homeScore awayScore date competition status
    }
  }
`;

export const GET_LIVE_RECENT_MATCHES = gql`
  query GetLiveRecentMatches($days: Int, $limit: Int) {
    liveRecentMatches(days: $days, limit: $limit) {
      apiId homeTeam awayTeam homeTeamLogo awayTeamLogo
      homeScore awayScore date competition status
    }
  }
`;

export const GET_LIVE_TOP_SCORERS = gql`
  query GetLiveTopScorers($competition: String, $limit: Int) {
    liveTopScorers(competition: $competition, limit: $limit) {
      apiId name teamName teamLogo goals assists
    }
  }
`;

export const GET_LIVE_STANDINGS = gql`
  query GetLiveStandings($competition: String!) {
    liveStandings(competition: $competition) {
      type group
      table {
        position teamApiId teamName teamLogo
        playedGames won draw lost points
        goalsFor goalsAgainst goalDifference form
      }
    }
  }
`;

export const GET_LIVE_COMPETITION_INFO = gql`
  query GetLiveCompetitionInfo($competition: String!) {
    liveCompetitionInfo(competition: $competition) {
      code name currentMatchday seasonStart seasonEnd
    }
  }
`;

export const GET_LIVE_MATCHDAY = gql`
  query GetLiveMatchday($competition: String!, $matchday: Int!) {
    liveMatchday(competition: $competition, matchday: $matchday) {
      apiId homeTeam awayTeam homeTeamLogo awayTeamLogo
      homeScore awayScore date competition status
    }
  }
`;

export const GET_LIVE_TEAM_MATCHES = gql`
  query GetLiveTeamMatches($teamId: Int!, $limit: Int) {
    liveTeamMatches(teamId: $teamId, limit: $limit) {
      apiId homeTeam awayTeam homeTeamLogo awayTeamLogo
      homeScore awayScore date competition status
    }
  }
`;

export const GET_LIVE_PLAYER_DETAIL = gql`
  query GetLivePlayerDetail($playerId: Int!) {
    livePlayerDetail(playerId: $playerId) {
      apiId name firstName lastName dateOfBirth
      nationality position shirtNumber
      currentTeamName currentTeamLogo
    }
  }
`;

// ─── DATABASE QUERIES ─────────────────────────────────

export const GET_DB_CLUBS = gql`
  query GetDbClubs($page: Int, $limit: Int) {
    clubs(page: $page, limit: $limit) {
      items { id name country league founded stadium logo }
      total page totalPages
    }
  }
`;

export const GET_DB_PLAYERS = gql`
  query GetDbPlayers($page: Int, $limit: Int) {
    players(page: $page, limit: $limit) {
      items { id name position nationality age number goals assists club { id name logo } }
      total page totalPages
    }
  }
`;

export const GET_DB_MATCHES = gql`
  query GetDbMatches($page: Int, $limit: Int) {
    matches(page: $page, limit: $limit, sortBy: "date", sortOrder: DESC) {
      items { id homeScore awayScore date competition status homeClub { id name logo } awayClub { id name logo } }
      total page totalPages
    }
  }
`;

// ─── DATABASE MUTATIONS ───────────────────────────────

export const CREATE_CLUB = gql`
  mutation CreateClub($input: ClubInput!) {
    createClub(input: $input) { id name country league founded stadium logo }
  }
`;
export const UPDATE_CLUB = gql`
  mutation UpdateClub($id: ID!, $input: UpdateClubInput!) {
    updateClub(id: $id, input: $input) { id name country league founded stadium logo }
  }
`;
export const DELETE_CLUB = gql`
  mutation DeleteClub($id: ID!) { deleteClub(id: $id) }
`;

export const CREATE_PLAYER = gql`
  mutation CreatePlayer($input: PlayerInput!) {
    createPlayer(input: $input) { id name position nationality age number goals assists club { id name logo } }
  }
`;
export const UPDATE_PLAYER = gql`
  mutation UpdatePlayer($id: ID!, $input: UpdatePlayerInput!) {
    updatePlayer(id: $id, input: $input) { id name position nationality age number goals assists club { id name logo } }
  }
`;
export const DELETE_PLAYER = gql`
  mutation DeletePlayer($id: ID!) { deletePlayer(id: $id) }
`;

export const CREATE_MATCH = gql`
  mutation CreateMatch($input: MatchInput!) {
    createMatch(input: $input) { id homeScore awayScore date competition status homeClub { id name logo } awayClub { id name logo } }
  }
`;
export const UPDATE_MATCH = gql`
  mutation UpdateMatch($id: ID!, $input: UpdateMatchInput!) {
    updateMatch(id: $id, input: $input) { id homeScore awayScore date competition status homeClub { id name logo } awayClub { id name logo } }
  }
`;
export const DELETE_MATCH = gql`
  mutation DeleteMatch($id: ID!) { deleteMatch(id: $id) }
`;

// ─── AUTH ─────────────────────────────────────────────

export const CLIENT_TOKEN = gql`
  mutation ClientToken($clientId: String!, $clientSecret: String!) {
    clientToken(clientId: $clientId, clientSecret: $clientSecret)
  }
`;

export const LOGIN = gql`
  mutation Login($username: String!, $password: String!) {
    login(username: $username, password: $password) { token user { id username role } }
  }
`;
export const REGISTER = gql`
  mutation Register($username: String!, $password: String!) {
    register(username: $username, password: $password) { token user { id username role } }
  }
`;

// ─── SUBSCRIPTIONS ────────────────────────────────────
export const PLAYER_CREATED_SUB = gql`
  subscription OnPlayerCreated {
    playerCreated { id name position club { name } }
  }
`;
export const PLAYER_UPDATED_SUB = gql`
  subscription OnPlayerUpdated {
    playerUpdated { id name position club { name } }
  }
`;
export const PLAYER_DELETED_SUB = gql`
  subscription OnPlayerDeleted {
    playerDeleted
  }
`;
export const MATCH_UPDATED_SUB = gql`
  subscription OnMatchUpdated {
    matchUpdated { id homeScore awayScore status homeClub { name logo } awayClub { name logo } }
  }
`;
export const CLUB_CREATED_SUB = gql`
  subscription OnClubCreated {
    clubCreated { id name country }
  }
`;

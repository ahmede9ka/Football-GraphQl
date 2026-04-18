# Football GraphQL — API Documentation

**Endpoint:** `http://localhost:4000/graphql`  
**Protocol:** HTTP (queries & mutations) · WebSocket `ws://localhost:4000/graphql` (subscriptions)  
**Specification:** GraphQL (Apollo Server 4)

---

## Table of Contents

1. [Authentication](#1-authentication)
2. [Access Levels](#2-access-levels)
3. [Available Competitions](#3-available-competitions)
4. [Queries — Live (football-data.org)](#4-queries--live-football-dataorg)
5. [Queries — Database](#5-queries--database)
6. [Mutations — Auth](#6-mutations--auth)
7. [Mutations — CRUD (requires user token)](#7-mutations--crud-requires-user-token)
8. [Subscriptions](#8-subscriptions)
9. [Type Reference](#9-type-reference)
10. [Error Codes](#10-error-codes)

---

## 1. Authentication

The API uses a two-tier JWT system. Every request must carry a valid token in the HTTP header:

```
Authorization: Bearer <token>
```

### Step 1 — Get a client token (application bootstrap)

Call this mutation **without any token**. It identifies the application itself and returns a short-lived JWT that unlocks read access.

```graphql
mutation ClientToken($clientId: String!, $clientSecret: String!) {
  clientToken(clientId: $clientId, clientSecret: $clientSecret)
}
```

**Variables:**
```json
{
  "clientId": "football-app",
  "clientSecret": "s3cr3t-k3y-2024"
}
```

**Returns:** `String` — a signed JWT (expires in **7 days**)

> The React frontend automatically calls this mutation on startup and stores the token in `localStorage.clientToken`. You only need to call it manually when using the API directly (e.g., Apollo Sandbox).

---

### Step 2 — Log in as a user (required for write operations)

```graphql
mutation Login($username: String!, $password: String!) {
  login(username: $username, password: $password) {
    token
    user { id username role }
  }
}
```

**Variables:**
```json
{ "username": "admin", "password": "admin123" }
```

**Returns:** `AuthPayload` — contains a user JWT (expires in **24 hours**) and user profile

---

### Registering a new account

```graphql
mutation Register($username: String!, $password: String!) {
  register(username: $username, password: $password) {
    token
    user { id username role }
  }
}
```

---

## 2. Access Levels

| Token type | Read queries | Write mutations |
|---|---|---|
| None | Blocked (401) | Blocked |
| Client token (`clientToken`) | **Allowed** | Blocked |
| User token (`login`) | **Allowed** | **Allowed** |

Operations that do **not** require any token: `clientToken`, `login`, `register`, `IntrospectionQuery`.

---

## 3. Available Competitions

The following competition codes are accepted by any `competition` argument:

| Code | Name |
|---|---|
| `PL` | Premier League |
| `BL1` | Bundesliga |
| `SA` | Serie A |
| `PD` | La Liga |
| `FL1` | Ligue 1 |
| `CL` | Champions League |

You may pass either the short code (`"PL"`) or the full name (`"Premier League"`).

---

## 4. Queries — Live (football-data.org)

These queries fetch data directly from the football-data.org API. Nothing is written to the database.

---

### `liveClubs`

Returns all clubs participating in a competition, including their full squad.

```graphql
query GetLiveClubs($competition: String) {
  liveClubs(competition: $competition) {
    apiId
    name
    country
    league
    founded
    stadium
    logo
    squad {
      apiId
      name
      position
      nationality
      age
      number
    }
  }
}
```

| Argument | Type | Default | Description |
|---|---|---|---|
| `competition` | `String` | `"PL"` | Competition code or full name |

**Returns:** `[LiveClub!]!`

---

### `liveCompetitionMatches`

Returns all matches (past and upcoming) for a competition in the current season.

```graphql
query GetLiveCompetitionMatches($competition: String!) {
  liveCompetitionMatches(competition: $competition) {
    apiId
    homeTeam
    awayTeam
    homeTeamLogo
    awayTeamLogo
    homeScore
    awayScore
    date
    competition
    status
  }
}
```

| Argument | Type | Required | Description |
|---|---|---|---|
| `competition` | `String!` | Yes | Competition code or full name |

**Returns:** `[LiveMatch!]!`

---

### `liveRecentMatches`

Returns recently finished matches across all accessible competitions.

```graphql
query GetLiveRecentMatches($days: Int, $limit: Int) {
  liveRecentMatches(days: $days, limit: $limit) {
    apiId
    homeTeam
    awayTeam
    homeTeamLogo
    awayTeamLogo
    homeScore
    awayScore
    date
    competition
    status
  }
}
```

| Argument | Type | Default | Description |
|---|---|---|---|
| `days` | `Int` | `7` | How many days back to look |
| `limit` | `Int` | `20` | Maximum number of results |

**Returns:** `[LiveMatch!]!`

---

### `liveTopScorers`

Returns the top goal scorers for a competition.

```graphql
query GetLiveTopScorers($competition: String, $limit: Int) {
  liveTopScorers(competition: $competition, limit: $limit) {
    apiId
    name
    teamName
    teamLogo
    goals
    assists
  }
}
```

| Argument | Type | Default | Description |
|---|---|---|---|
| `competition` | `String` | `"PL"` | Competition code or full name |
| `limit` | `Int` | `10` | Number of scorers to return |

**Returns:** `[LiveScorer!]!`

---

### `liveStandings`

Returns the league table for a competition. Champions League returns multiple groups.

```graphql
query GetLiveStandings($competition: String!) {
  liveStandings(competition: $competition) {
    type
    group
    table {
      position
      teamApiId
      teamName
      teamLogo
      playedGames
      won
      draw
      lost
      points
      goalsFor
      goalsAgainst
      goalDifference
      form
    }
  }
}
```

| Argument | Type | Required | Description |
|---|---|---|---|
| `competition` | `String!` | Yes | Competition code or full name |

**Returns:** `[StandingGroup!]!`

> For domestic leagues, there is typically one group with `type: "TOTAL"`. For the Champions League, `type` can also be `"HOME"` or `"AWAY"` — filter to `type === "TOTAL"` for the standard table. The `group` field (e.g. `"GROUP_A"`) identifies CL groups.

---

### `liveCompetitionInfo`

Returns metadata about a competition's current season.

```graphql
query GetLiveCompetitionInfo($competition: String!) {
  liveCompetitionInfo(competition: $competition) {
    code
    name
    currentMatchday
    seasonStart
    seasonEnd
  }
}
```

| Argument | Type | Required | Description |
|---|---|---|---|
| `competition` | `String!` | Yes | Competition code or full name |

**Returns:** `CompetitionInfo`

---

### `liveMatchday`

Returns all matches for a specific matchday within a competition.

```graphql
query GetLiveMatchday($competition: String!, $matchday: Int!) {
  liveMatchday(competition: $competition, matchday: $matchday) {
    apiId
    homeTeam
    awayTeam
    homeTeamLogo
    awayTeamLogo
    homeScore
    awayScore
    date
    status
  }
}
```

| Argument | Type | Required | Description |
|---|---|---|---|
| `competition` | `String!` | Yes | Competition code or full name |
| `matchday` | `Int!` | Yes | Matchday number (1-based) |

**Returns:** `[LiveMatch!]!`

---

### `liveTeamMatches`

Returns recent and upcoming matches for a specific team.

```graphql
query GetLiveTeamMatches($teamId: Int!, $limit: Int) {
  liveTeamMatches(teamId: $teamId, limit: $limit) {
    apiId
    homeTeam
    awayTeam
    homeTeamLogo
    awayTeamLogo
    homeScore
    awayScore
    date
    competition
    status
  }
}
```

| Argument | Type | Required | Description |
|---|---|---|---|
| `teamId` | `Int!` | Yes | football-data.org team ID (from `LiveClub.apiId`) |
| `limit` | `Int` | `20` | Maximum number of matches |

**Returns:** `[LiveMatch!]!`

---

### `livePlayerDetail`

Returns the full profile of a single player.

```graphql
query GetLivePlayerDetail($playerId: Int!) {
  livePlayerDetail(playerId: $playerId) {
    apiId
    name
    firstName
    lastName
    dateOfBirth
    nationality
    position
    shirtNumber
    currentTeamName
    currentTeamLogo
  }
}
```

| Argument | Type | Required | Description |
|---|---|---|---|
| `playerId` | `Int!` | Yes | football-data.org person ID (from `LivePlayer.apiId`) |

**Returns:** `PlayerDetail`

---

## 5. Queries — Database

These queries return data stored in the local MySQL database. They support pagination, filtering, and sorting.

---

### `clubs`

```graphql
query GetClubs($page: Int, $limit: Int, $search: String, $sortBy: String, $sortOrder: SortOrder) {
  clubs(page: $page, limit: $limit, search: $search, sortBy: $sortBy, sortOrder: $sortOrder) {
    items {
      id
      name
      country
      league
      founded
      stadium
      logo
    }
    total
    page
    totalPages
  }
}
```

| Argument | Type | Default | Description |
|---|---|---|---|
| `page` | `Int` | `1` | Page number |
| `limit` | `Int` | `10` | Items per page (max 50) |
| `search` | `String` | — | Filter by name (partial match) |
| `sortBy` | `String` | `"name"` | Field to sort by |
| `sortOrder` | `SortOrder` | `ASC` | `ASC` or `DESC` |

**Returns:** `PaginatedClubs!`

---

### `players`

```graphql
query GetPlayers($page: Int, $limit: Int, $filter: PlayerFilter, $sortBy: String, $sortOrder: SortOrder) {
  players(page: $page, limit: $limit, filter: $filter, sortBy: $sortBy, sortOrder: $sortOrder) {
    items {
      id
      name
      position
      nationality
      age
      number
      goals
      assists
      club { id name logo }
    }
    total
    page
    totalPages
  }
}
```

**`PlayerFilter` fields:**

| Field | Type | Description |
|---|---|---|
| `position` | `Position` | `Goalkeeper` · `Defender` · `Midfielder` · `Forward` |
| `nationality` | `String` | Partial match |
| `clubId` | `Int` | Exact club ID |
| `minGoals` | `Int` | Minimum goal count |

---

### `matches`

```graphql
query GetMatches($page: Int, $limit: Int, $filter: MatchFilter, $sortBy: String, $sortOrder: SortOrder) {
  matches(page: $page, limit: $limit, filter: $filter, sortBy: $sortBy, sortOrder: $sortOrder) {
    items {
      id
      homeClub { id name logo }
      awayClub { id name logo }
      homeScore
      awayScore
      date
      competition
      status
    }
    total
    page
    totalPages
  }
}
```

**`MatchFilter` fields:**

| Field | Type | Description |
|---|---|---|
| `clubId` | `Int` | Home or away club ID |
| `competition` | `String` | Exact competition name |
| `status` | `MatchStatus` | `Scheduled` · `Live` · `Finished` |
| `dateFrom` | `String` | ISO date `YYYY-MM-DD` |
| `dateTo` | `String` | ISO date `YYYY-MM-DD` |

---

### `club` / `player` / `match`

Fetch a single record by ID.

```graphql
query { club(id: "1")   { id name stadium players { name } } }
query { player(id: "5") { id name goals club { name } } }
query { match(id: "12") { id homeClub { name } awayClub { name } homeScore awayScore } }
```

---

## 6. Mutations — Auth

These mutations do **not** require a token.

| Mutation | Description |
|---|---|
| `clientToken(clientId, clientSecret)` | Returns an application-level JWT (read-only access) |
| `login(username, password)` | Returns a user JWT + profile |
| `register(username, password)` | Creates a new account and returns a user JWT + profile |

---

## 7. Mutations — CRUD (requires user token)

All mutations below require an `Authorization: Bearer <user_token>` header. A client token is **not** sufficient.

---

### Clubs

```graphql
# Create
mutation CreateClub($input: ClubInput!) {
  createClub(input: $input) { id name country league }
}

# Update
mutation UpdateClub($id: ID!, $input: ClubInput!) {
  updateClub(id: $id, input: $input) { id name country league }
}

# Delete
mutation DeleteClub($id: ID!) {
  deleteClub(id: $id)
}
```

**`ClubInput` fields:**

| Field | Type | Required |
|---|---|---|
| `name` | `String!` | Yes |
| `country` | `String!` | Yes |
| `league` | `String!` | Yes |
| `founded` | `Int` | No |
| `stadium` | `String` | No |
| `logo` | `String` | No (URL) |

---

### Players

```graphql
# Create
mutation CreatePlayer($input: PlayerInput!) {
  createPlayer(input: $input) { id name position club { name } }
}

# Update
mutation UpdatePlayer($id: ID!, $input: PlayerInput!) {
  updatePlayer(id: $id, input: $input) { id name position goals assists }
}

# Delete
mutation DeletePlayer($id: ID!) {
  deletePlayer(id: $id)
}
```

**`PlayerInput` fields:**

| Field | Type | Required |
|---|---|---|
| `name` | `String!` | Yes |
| `position` | `Position!` | Yes |
| `nationality` | `String!` | Yes |
| `age` | `Int` | No |
| `number` | `Int` | No |
| `goals` | `Int` | No |
| `assists` | `Int` | No |
| `clubId` | `Int` | No |

---

### Matches

```graphql
# Create
mutation CreateMatch($input: MatchInput!) {
  createMatch(input: $input) {
    id homeClub { name } awayClub { name } homeScore awayScore date status
  }
}

# Update
mutation UpdateMatch($id: ID!, $input: MatchInput!) {
  updateMatch(id: $id, input: $input) {
    id homeScore awayScore status
  }
}

# Delete
mutation DeleteMatch($id: ID!) {
  deleteMatch(id: $id)
}
```

**`MatchInput` fields:**

| Field | Type | Required |
|---|---|---|
| `homeClubId` | `Int!` | Yes |
| `awayClubId` | `Int!` | Yes |
| `date` | `String!` | Yes (ISO `YYYY-MM-DD`) |
| `homeScore` | `Int` | No |
| `awayScore` | `Int` | No |
| `competition` | `String` | No |
| `status` | `MatchStatus` | No (default `Scheduled`) |

---

### `syncFromApi`

Performs a full synchronisation from football-data.org into the database: clubs, squads, and matches for all 6 competitions. This is a long-running operation (rate-limited to one request per 7 seconds per competition).

```graphql
mutation {
  syncFromApi {
    clubs
    players
    matches
    message
  }
}
```

**Returns:** `SyncResult!` — counts of synced records and a summary message.  
**Auth:** User token required.

---

## 8. Subscriptions

Subscriptions use WebSocket (`ws://localhost:4000/graphql`). The Apollo Client is pre-configured to route `subscription` operations over WebSocket automatically.

---

### `playerCreated`

Fires when a new player is created via `createPlayer`.

```graphql
subscription {
  playerCreated {
    id name position nationality
    club { id name }
  }
}
```

---

### `playerUpdated`

Fires when a player is updated via `updatePlayer`.

```graphql
subscription {
  playerUpdated {
    id name goals assists
  }
}
```

---

### `playerDeleted`

Fires when a player is deleted. Returns the deleted player's ID.

```graphql
subscription {
  playerDeleted
}
```

---

### `matchUpdated`

Fires when a match is updated via `updateMatch`.

```graphql
subscription {
  matchUpdated {
    id homeScore awayScore status
    homeClub { name logo }
    awayClub { name logo }
  }
}
```

---

### `clubCreated`

Fires when a new club is created via `createClub`.

```graphql
subscription {
  clubCreated {
    id name country league logo
  }
}
```

---

## 9. Type Reference

### `LiveClub`
| Field | Type | Description |
|---|---|---|
| `apiId` | `Int` | football-data.org team ID |
| `name` | `String!` | Club name |
| `country` | `String` | Country |
| `league` | `String` | Competition name |
| `founded` | `Int` | Year founded |
| `stadium` | `String` | Home stadium |
| `logo` | `String` | Crest URL |
| `squad` | `[LivePlayer!]` | Current squad |

### `LivePlayer`
| Field | Type |
|---|---|
| `apiId` | `Int` |
| `name` | `String!` |
| `position` | `String` (`Goalkeeper` · `Defender` · `Midfielder` · `Forward`) |
| `nationality` | `String` |
| `age` | `Int` |
| `number` | `Int` |

### `LiveMatch`
| Field | Type |
|---|---|
| `apiId` | `Int` |
| `homeTeam` | `String!` |
| `awayTeam` | `String!` |
| `homeTeamLogo` | `String` |
| `awayTeamLogo` | `String` |
| `homeScore` | `Int` |
| `awayScore` | `Int` |
| `date` | `String` (YYYY-MM-DD) |
| `competition` | `String` |
| `status` | `String` (`Scheduled` · `Live` · `Finished`) |

### `LiveScorer`
| Field | Type |
|---|---|
| `apiId` | `Int` |
| `name` | `String` |
| `teamName` | `String` |
| `teamLogo` | `String` |
| `goals` | `Int` |
| `assists` | `Int` |

### `StandingGroup`
| Field | Type | Description |
|---|---|---|
| `type` | `String` | `TOTAL` · `HOME` · `AWAY` |
| `group` | `String` | CL group name (e.g. `GROUP_A`), null for leagues |
| `table` | `[StandingRow!]!` | Ordered standings table |

### `StandingRow`
| Field | Type |
|---|---|
| `position` | `Int!` |
| `teamApiId` | `Int` |
| `teamName` | `String!` |
| `teamLogo` | `String` |
| `playedGames` | `Int` |
| `won` | `Int` |
| `draw` | `Int` |
| `lost` | `Int` |
| `points` | `Int` |
| `goalsFor` | `Int` |
| `goalsAgainst` | `Int` |
| `goalDifference` | `Int` |
| `form` | `String` (e.g. `"W,D,L,W,W"`) |

### `CompetitionInfo`
| Field | Type |
|---|---|
| `code` | `String` |
| `name` | `String` |
| `currentMatchday` | `Int` |
| `seasonStart` | `String` (YYYY-MM-DD) |
| `seasonEnd` | `String` (YYYY-MM-DD) |

### `PlayerDetail`
| Field | Type |
|---|---|
| `apiId` | `Int` |
| `name` | `String` |
| `firstName` | `String` |
| `lastName` | `String` |
| `dateOfBirth` | `String` (YYYY-MM-DD) |
| `nationality` | `String` |
| `position` | `String` |
| `shirtNumber` | `Int` |
| `currentTeamName` | `String` |
| `currentTeamLogo` | `String` |

### `AuthPayload`
| Field | Type |
|---|---|
| `token` | `String!` |
| `user` | `User!` |

### `SyncResult`
| Field | Type |
|---|---|
| `clubs` | `Int!` |
| `players` | `Int!` |
| `matches` | `Int!` |
| `message` | `String!` |

### Enums

**`Position`:** `Goalkeeper` · `Defender` · `Midfielder` · `Forward`

**`MatchStatus`:** `Scheduled` · `Live` · `Finished`

**`SortOrder`:** `ASC` · `DESC`

---

## 10. Error Codes

| Extension code | Meaning |
|---|---|
| `UNAUTHENTICATED` | No token provided, or token is invalid/expired |
| `FORBIDDEN` | A client token was used on a write operation (user token required) |
| `BAD_USER_INPUT` | Invalid argument value (e.g. wrong enum, missing required field) |
| `INTERNAL_SERVER_ERROR` | Unexpected server-side error |

All errors follow the standard GraphQL error envelope:

```json
{
  "errors": [
    {
      "message": "Not authenticated. Please provide a valid token.",
      "extensions": { "code": "UNAUTHENTICATED" }
    }
  ]
}
```

---

## Quick-start with Apollo Sandbox

1. Open [Apollo Sandbox](https://studio.apollographql.com/sandbox/explorer)
2. Set the endpoint to `http://localhost:4000/graphql`
3. Call `clientToken` first (no headers needed) — copy the returned string
4. Add the header: `Authorization: Bearer <clientToken>`
5. For write operations, call `login` instead and use the returned user token

---

*Source: `football-data.org` v4 free tier — 10 requests/minute. Bulk sync operations use a 7-second delay between calls.*

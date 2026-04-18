# GraphQL Usage — Frontend

This document describes how Apollo Client and GraphQL operations are used throughout the React frontend.  
File paths are relative to `frontend/src/`.

---

## Table of Contents

1. [Client Setup](#1-client-setup)
2. [Bootstrap — Client Token](#2-bootstrap--client-token)
3. [Dashboard](#3-dashboard)
4. [Clubs](#4-clubs)
5. [Players](#5-players)
6. [Matches](#6-matches)
7. [Standings](#7-standings)
8. [Authentication (Login page)](#8-authentication-login-page)
9. [Hook patterns used across the app](#9-hook-patterns-used-across-the-app)

---

## 1. Client Setup

**File:** `graphql/client.js`

```
HTTP  → authLink → httpLink  (queries & mutations)
WS    → wsLink               (subscriptions only)
       ↑
     split() routes subscriptions to WS, everything else to HTTP
```

### Auth link

Before every HTTP request, `setContext` reads the token from `localStorage` and injects it as the `Authorization` header:

```
localStorage.token       ← set after login (user JWT, 24h)
localStorage.clientToken ← set at bootstrap (client JWT, 7d)
```

User token takes priority. If the user is not logged in the client token is used as fallback, so all queries are still authenticated.

```js
// graphql/client.js
const authLink = setContext((_, { headers }) => {
  const token = localStorage.getItem('token') || localStorage.getItem('clientToken');
  return { headers: { ...headers, authorization: token ? `Bearer ${token}` : '' } };
});
```

---

## 2. Bootstrap — Client Token

**File:** `index.js`

The app does **not** render until a valid client token is available. On startup:

1. Check `localStorage.clientToken`
2. If missing or expired (decoded `exp` field is in the past), call the `ClientToken` mutation via a plain `fetch` — no Apollo Client involved at this point, since the client itself needs the token to function
3. Store the returned token in `localStorage.clientToken`
4. Mount the React tree

```js
// index.js (simplified)
async function bootstrap() {
  const existing = localStorage.getItem('clientToken');
  if (!existing || isTokenExpired(existing)) {
    const res = await fetch('http://localhost:4000/graphql', {
      method: 'POST',
      body: JSON.stringify({
        operationName: 'ClientToken',
        query: `mutation ClientToken(...) { clientToken(...) }`,
        variables: { clientId: '...', clientSecret: '...' },
      }),
    });
    const { data } = await res.json();
    localStorage.setItem('clientToken', data.clientToken);
  }
  ReactDOM.createRoot(...).render(<App />);
}
```

**Why plain `fetch`?** Apollo Client reads the token inside `authLink` which runs per-request. The very first request must carry a token, so we need to obtain it before Apollo is first used.

---

## 3. Dashboard

**File:** `pages/Dashboard.js`  
**State:** `competition` (default `"PL"`) — drives all three queries simultaneously.

### Queries

| Hook call | Operation | Variables | Purpose |
|---|---|---|---|
| `useQuery(GET_LIVE_CLUBS)` | `liveClubs` | `{ competition }` | Stat cards (club count, total players), clubs strip at the bottom |
| `useQuery(GET_LIVE_TOP_SCORERS)` | `liveTopScorers` | `{ competition, limit: 10 }` | Top scorers table |
| `useQuery(GET_LIVE_COMPETITION_MATCHES)` | `liveCompetitionMatches` | `{ competition }` | Recent results panel (client-side filtered to `status === 'Finished'`, sorted desc, first 10) |

### Data flow

```
competition picker
      │
      ├─ GET_LIVE_CLUBS          → clubs[]      → stat cards + clubs strip
      ├─ GET_LIVE_TOP_SCORERS    → scorers[]    → top scorers table
      └─ GET_LIVE_COMPETITION_MATCHES → matches[]
                                        │
                                        └─ .filter(Finished).sort().slice(0,10)
                                                       → recent results panel
```

### No mutations, no `skip`

All three queries always fire when the component mounts and re-fire when `competition` changes. Apollo's default cache-first policy means switching back to a previously loaded competition is instant.

---

## 4. Clubs

**File:** `pages/Clubs.js`  
**State:** `competition`, `selectedId` (the `apiId` of the clicked club), `search`, `dbPage`

### Queries

| Hook call | Operation | Variables | `skip` | Purpose |
|---|---|---|---|---|
| `useQuery(GET_LIVE_CLUBS)` | `liveClubs` | `{ competition }` | never | Club list table + squad panel |
| `useQuery(GET_DB_CLUBS)` | `clubs` | `{ page: dbPage, limit: 8 }` | never | Database section table |
| `useQuery(GET_LIVE_TEAM_MATCHES)` | `liveTeamMatches` | `{ teamId: selectedId, limit: 10 }` | `!selectedId` | Fixtures & Results panel (only when a club row is clicked) |

### `skip` pattern — conditional query

`liveTeamMatches` is expensive (a separate API call per team). It is only sent when `selectedId` is non-null, i.e. the user has clicked a row:

```js
const { data: teamMatchesData } = useQuery(GET_LIVE_TEAM_MATCHES, {
  variables: { teamId: selectedId, limit: 10 },
  skip: !selectedId,   // ← no network request until a club is selected
});
```

### Derived state (computed after all hooks)

```js
const allLive  = liveData?.liveClubs || [];
const filtered = search ? allLive.filter(...) : allLive;
const selected = filtered.find((c) => c.apiId === selectedId) || null;
```

`selected` is derived from `filtered`, which is derived from the API response. It is **not** stored in state — it is recomputed on every render. This ensures the detail panel stays consistent with the list even after search changes.

> **Important:** `selected` must be computed **before** any JSX that references it, and **after** the `useQuery` calls (React hooks must not be called conditionally or after early returns).

### Mutations

| Hook | Operation | Triggered by | After success |
|---|---|---|---|
| `useMutation(CREATE_CLUB)` | `createClub` | "Add Club" modal submit | `refetch()` (DB query) |
| `useMutation(UPDATE_CLUB)` | `updateClub` | "Edit" modal submit | `refetch()` |
| `useMutation(DELETE_CLUB)` | `deleteClub` | "Delete" button → `window.confirm` | `refetch()` |

All mutations require a **user token** (`login`). With only a client token the server returns `FORBIDDEN`.

---

## 5. Players

**File:** `pages/Players.js`  
**State:** `competition`, `posFilter`, `clubFilter`, `search`, `page` (live browse) · `dbPage`, `modal`, `detailId` (DB/detail)

### Queries

| Hook call | Operation | Variables | `skip` | Purpose |
|---|---|---|---|---|
| `useQuery(GET_LIVE_CLUBS)` | `liveClubs` | `{ competition }` | never | Source of all live players (squads are embedded inside each club) |
| `useQuery(GET_LIVE_PLAYER_DETAIL)` | `livePlayerDetail` | `{ playerId: detailId }` | `detailId == null` | Player profile modal (fired on row click) |
| `useQuery(GET_DB_PLAYERS)` | `players` | `{ page: dbPage, limit: 10 }` | never | Database section |
| `useQuery(GET_DB_CLUBS)` | `clubs` | `{ limit: 100 }` | never | Club dropdown in Add/Edit player form |

### Live player list — `useMemo` flattening

The API returns clubs with embedded squads. The Players page flattens all squads into a single array using `useMemo` to avoid recomputing on every render:

```js
const allPlayers = useMemo(() => {
  const list = [];
  for (const club of (liveData?.liveClubs || [])) {
    for (const p of (club.squad || [])) {
      list.push({ ...p, clubName: club.name, clubLogo: club.logo });
    }
  }
  return list;
}, [liveData]);
```

Filters (position, club, search text) are applied in a second `useMemo` that depends on `allPlayers` plus the filter states. Client-side pagination (`PAGE_SIZE = 20`) then slices the result.

### Player detail — lazy load on click

```js
const { data: playerDetailData } = useQuery(GET_LIVE_PLAYER_DETAIL, {
  variables: { playerId: detailId },
  skip: detailId == null,    // no request until a row is clicked
});
```

Clicking a row calls `openDetail(p.apiId)` which sets `detailId` → Apollo sends the query → modal renders with the response. Because Apollo caches by `(operation, variables)`, clicking the same player a second time shows the cached result instantly.

### Mutations

| Hook | Operation | After success |
|---|---|---|
| `useMutation(CREATE_PLAYER)` | `createPlayer` | `refetch()` DB query |
| `useMutation(UPDATE_PLAYER)` | `updatePlayer` | `refetch()` |
| `useMutation(DELETE_PLAYER)` | `deletePlayer` | `refetch()` |

---

## 6. Matches

**File:** `pages/Matches.js`  
**State:** `competition` (includes `"recent"` option), `statusFilter`, `matchdayMode`, `matchday`

### Queries

| Hook call | Operation | Variables | `skip` condition | Purpose |
|---|---|---|---|---|
| `useQuery(GET_LIVE_COMPETITION_INFO)` | `liveCompetitionInfo` | `{ competition }` | `isRecent` | Seeds the current matchday number; drives the matchday navigator label |
| `useQuery(GET_LIVE_RECENT_MATCHES)` | `liveRecentMatches` | `{ days: 7, limit: 60 }` | `!isRecent` | Active when competition = `"recent"` |
| `useQuery(GET_LIVE_COMPETITION_MATCHES)` | `liveCompetitionMatches` | `{ competition }` | `isRecent \|\| showMatchday` | Full season list for a specific competition |
| `useQuery(GET_LIVE_MATCHDAY)` | `liveMatchday` | `{ competition, matchday }` | `!showMatchday \|\| matchday == null` | Single matchday view when "By Matchday" is toggled |
| `useQuery(GET_DB_MATCHES)` | `matches` | `{ page, limit: 8 }` | never | Database section |
| `useQuery(GET_DB_CLUBS)` | `clubs` | `{ limit: 100 }` | never | Club dropdowns in Add/Edit match form |

### Mutually exclusive live queries

Only one of the three live match queries is active at a time:

```
competition = "recent"
  └─ GET_LIVE_RECENT_MATCHES  (skip: false)
     GET_LIVE_COMPETITION_MATCHES (skip: true)
     GET_LIVE_MATCHDAY            (skip: true)

competition = "PL" + matchdayMode = false
  └─ GET_LIVE_COMPETITION_MATCHES (skip: false)
     GET_LIVE_RECENT_MATCHES      (skip: true)
     GET_LIVE_MATCHDAY            (skip: true)

competition = "PL" + matchdayMode = true
  └─ GET_LIVE_MATCHDAY            (skip: false)
     GET_LIVE_RECENT_MATCHES      (skip: true)
     GET_LIVE_COMPETITION_MATCHES (skip: true)
```

The active result is unified into one `rawMatches` variable:

```js
let rawMatches = [];
if (isRecent)          rawMatches = recentData?.liveRecentMatches || [];
else if (showMatchday) rawMatches = matchdayData?.liveMatchday || [];
else                   rawMatches = compData?.liveCompetitionMatches || [];
```

### `useEffect` — seeding the matchday

When the user switches competition, `liveCompetitionInfo` is re-fetched and the returned `currentMatchday` is written to state:

```js
useEffect(() => {
  const md = infoData?.liveCompetitionInfo?.currentMatchday;
  if (md != null) setMatchday(md);
}, [infoData]);
```

This means the matchday navigator always starts at the current real-world matchday for the selected competition, with no hardcoded value.

### Mutations

| Hook | Operation | After success |
|---|---|---|
| `useMutation(CREATE_MATCH)` | `createMatch` | `refetch()` DB query |
| `useMutation(UPDATE_MATCH)` | `updateMatch` | `refetch()` |
| `useMutation(DELETE_MATCH)` | `deleteMatch` | `refetch()` |

---

## 7. Standings

**File:** `pages/Standings.js`  
**State:** `competition` (default `"PL"`)

### Query

```js
const { data, loading } = useQuery(GET_LIVE_STANDINGS, { variables: { competition } });
```

| Operation | Returns | Notes |
|---|---|---|
| `liveStandings` | `[StandingGroup!]!` | Each group has `type` (`TOTAL`/`HOME`/`AWAY`) and `table` |

### Client-side filtering

The API returns three groups per competition (TOTAL, HOME, AWAY). Only `TOTAL` is shown:

```js
const totalGroups = groups.filter((g) => g.type === 'TOTAL');
```

For the Champions League, `totalGroups` contains one entry per group stage group (GROUP_A, GROUP_B, …). Each is rendered as a separate table with the group name as a title.

### No mutations

Standings is read-only. No mutations, no `skip`, no `refetch`.

---

## 8. Authentication (Login page)

**File:** `pages/Login.js`

### Mutations

```js
const [login]    = useMutation(LOGIN);
const [register] = useMutation(REGISTER);
```

On success, the returned `{ token, user }` is passed to `App.js`'s `handleLogin` callback:

```js
// App.js
const handleLogin = (userData, token) => {
  localStorage.setItem('token', token);       // user JWT → used by authLink
  localStorage.setItem('user', JSON.stringify(userData));
  setUser(userData);
};
```

From this point every Apollo request carries the user token, granting write access.

On logout (`handleLogout`), `token` and `user` are removed from `localStorage`. The `clientToken` is **not** removed — it remains valid for read-only access without requiring a re-login.

---

## 9. Hook patterns used across the app

### Pattern A — Always-on query

```js
const { data, loading } = useQuery(OPERATION, { variables: { ... } });
```

Used when data is always needed (club list, DB tables). Re-fires automatically when variables change.

---

### Pattern B — Conditional query with `skip`

```js
const { data } = useQuery(OPERATION, {
  variables: { id: someId },
  skip: someId == null,
});
```

Used to avoid unnecessary API calls. Apollo does not send the query while `skip` is `true`. When `skip` becomes `false` (e.g. user clicks a row), the query fires immediately.

Examples in this app:
- `GET_LIVE_TEAM_MATCHES` — only when a club is selected
- `GET_LIVE_PLAYER_DETAIL` — only when a player row is clicked
- `GET_LIVE_COMPETITION_INFO` — only when not in "recent" mode
- `GET_LIVE_MATCHDAY` — only when matchday mode is active

---

### Pattern C — Mutation with manual refetch

```js
const [doMutation] = useMutation(SOME_MUTATION);
const { refetch } = useQuery(SOME_QUERY);

const handleSubmit = async () => {
  await doMutation({ variables: { ... } });
  refetch();  // re-fetch the list so the UI reflects the change
};
```

Apollo's normalised cache could update automatically via `update` callbacks, but the explicit `refetch()` approach is used here for simplicity and correctness — it guarantees the server state is reflected exactly.

---

### Pattern D — Derived state, not extra state

Filtered/transformed views of query results are computed with `useMemo` or inline, never stored in separate `useState`. This prevents the query result and the UI from going out of sync:

```js
// Players.js — flattening all squads into one list
const allPlayers = useMemo(() => {
  return (liveData?.liveClubs || []).flatMap(c =>
    (c.squad || []).map(p => ({ ...p, clubName: c.name }))
  );
}, [liveData]);

// Dashboard.js — filtering finished matches inline
const matches = (matchesData?.liveCompetitionMatches || [])
  .filter((m) => m.status === 'Finished')
  .sort(...)
  .slice(0, 10);
```

---

### Pattern E — Toast notifications for mutation feedback

All mutation results (success or error) are communicated through a local `toast` state that auto-clears after 3 seconds. No global state management library is involved:

```js
const showToast = (msg) => {
  setToast(msg);
  setTimeout(() => setToast(''), 3000);
};

// Usage:
try {
  await createClub({ variables: { input } });
  showToast('Club added to database');
} catch (err) {
  showToast(`Error: ${err.message}`);
}
```

---

## Operation → Page map

| Operation | Dashboard | Clubs | Players | Matches | Standings |
|---|:---:|:---:|:---:|:---:|:---:|
| `liveClubs` | ✓ | ✓ | ✓ | | |
| `liveCompetitionMatches` | ✓ | | | ✓ | |
| `liveRecentMatches` | | | | ✓ | |
| `liveTopScorers` | ✓ | | | | |
| `liveStandings` | | | | | ✓ |
| `liveCompetitionInfo` | | | | ✓ | |
| `liveMatchday` | | | | ✓ | |
| `liveTeamMatches` | | ✓ | | | |
| `livePlayerDetail` | | | ✓ | | |
| `clubs` (DB) | | ✓ | ✓ | ✓ | |
| `players` (DB) | | | ✓ | | |
| `matches` (DB) | | | | ✓ | |
| `createClub / updateClub / deleteClub` | | ✓ | | | |
| `createPlayer / updatePlayer / deletePlayer` | | | ✓ | | |
| `createMatch / updateMatch / deleteMatch` | | | | ✓ | |

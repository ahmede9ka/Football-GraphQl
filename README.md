# Full Stack Project

A complete GraphQL API + React client for managing football data (clubs, players, matches).

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Node.js, Apollo Server 4, Express |
| **Database** | MySQL + Sequelize ORM |
| **Auth** | JWT (JSON Web Tokens) |
| **Realtime** | GraphQL Subscriptions (WebSocket) |
| **Frontend** | React 18, Apollo Client, React Router |

## Features

- ✅ **Queries** – Clubs, Players, Matches with pagination, filtering, sorting
- ✅ **Mutations** – Full CRUD (Create, Read, Update, Delete) for all entities
- ✅ **Subscriptions** – Real-time notifications on player/match changes
- ✅ **Authentication** – JWT-based login/register, protected mutations
- ✅ **Pagination** – Cursor-based with page/limit/total
- ✅ **Filtering** – By position, nationality, club, status, date range
- ✅ **Sorting** – By any field, ASC/DESC
- ✅ **React Client** – Dashboard, Players, Clubs, Matches pages

## Quick Start

### Prerequisites
- Node.js 18+
- MySQL running locally

### 1. Setup Database

```sql
CREATE DATABASE football_graphql;
```

### 2. Backend

```bash
cd backend
cp .env.example .env        # Edit with your MySQL credentials
npm install
npm run seed                 # Populate database with sample data
npm run dev                  # Starts on http://localhost:4000/graphql
```

### 3. Frontend

```bash
cd frontend
npm install
npm start                    # Starts on http://localhost:3000
```

### 4. Login

Use the seeded admin account:
- **Username:** `admin`
- **Password:** `admin123`

## Project Structure

```
football-graphql/
├── backend/
│   ├── config/database.js          # Sequelize MySQL connection
│   ├── src/
│   │   ├── index.js                # Apollo Server + Express + WebSocket
│   │   ├── schema/typeDefs.js      # GraphQL schema (types, queries, mutations, subscriptions)
│   │   ├── resolvers/index.js      # All resolvers with auth, pagination, filtering
│   │   ├── models/                 # Sequelize models (Club, Player, Match, User)
│   │   ├── middleware/auth.js      # JWT authentication middleware
│   │   └── seeders/seed.js         # Sample data (10 clubs, 20 players, 10 matches)
│   └── .env.example
└── frontend/
    └── src/
        ├── graphql/
        │   ├── client.js           # Apollo Client (HTTP + WebSocket links)
        │   └── operations.js       # All queries, mutations, subscriptions
        ├── pages/
        │   ├── Dashboard.js        # Stats overview + top scorers
        │   ├── Players.js          # CRUD + filter/sort/paginate
        │   ├── Clubs.js            # List + search + create
        │   ├── Matches.js          # Scores + filter by status + create
        │   └── Login.js            # Auth page
        └── components/Navbar.js    # Sidebar navigation

```

## GraphQL API Examples

### Query – Get players with filtering
```graphql
query {
  players(page: 1, limit: 5, filter: { position: Forward, minGoals: 15 }, sortBy: "goals", sortOrder: DESC) {
    items { name goals assists club { name } }
    total totalPages
  }
}
```

### Mutation – Create a player (requires auth token)
```graphql
mutation {
  createPlayer(input: {
    name: "New Player"
    position: Forward
    nationality: "Tunisia"
    age: 23
    clubId: 1
  }) { id name club { name } }
}
```

### Subscription – Listen for match updates
```graphql
subscription {
  matchUpdated {
    homeClub { name }
    awayClub { name }
    homeScore awayScore status
  }
}
```

## API Testing

Open **Apollo Sandbox** at https://studio.apollographql.com/sandbox/explorer and set the endpoint to `http://localhost:4000/graphql`.

For authenticated requests, first call the `login` mutation, then add the header:
```
Authorization: Bearer <your_token>
```

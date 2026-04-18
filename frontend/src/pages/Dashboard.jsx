import React, { useState } from 'react';
import { useQuery } from '@apollo/client';
import { GET_LIVE_TOP_SCORERS, GET_LIVE_COMPETITION_MATCHES, GET_LIVE_CLUBS } from '../graphql/operations';

const COMPETITIONS = [
  { code: 'PL',  name: 'Premier League' },
  { code: 'BL1', name: 'Bundesliga' },
  { code: 'SA',  name: 'Serie A' },
  { code: 'PD',  name: 'La Liga' },
  { code: 'FL1', name: 'Ligue 1' },
  { code: 'CL',  name: 'Champions League' },
];

function ClubLogo({ logo, name, size = 26 }) {
  if (!logo) return <div style={{ width: size, height: size }} />;
  return (
    <img
      src={logo}
      alt={name}
      style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0 }}
      onError={(e) => { e.target.style.display = 'none'; }}
    />
  );
}

export default function Dashboard() {
  const [competition, setCompetition] = useState('PL');

  const { data: clubsData, loading: clubsLoading } = useQuery(GET_LIVE_CLUBS, {
    variables: { competition },
  });
  const { data: scorersData, loading: scorersLoading } = useQuery(GET_LIVE_TOP_SCORERS, {
    variables: { competition, limit: 10 },
  });
  const { data: matchesData, loading: matchesLoading } = useQuery(GET_LIVE_COMPETITION_MATCHES, {
    variables: { competition },
  });

  const clubs   = clubsData?.liveClubs || [];
  const scorers = scorersData?.liveTopScorers || [];

  // Show only recently finished matches for this competition, most recent first
  const matches = (matchesData?.liveCompetitionMatches || [])
    .filter((m) => m.status === 'Finished')
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 10);

  const totalPlayers = clubs.reduce((sum, c) => sum + (c.squad?.length || 0), 0);
  const compName = COMPETITIONS.find((c) => c.code === competition)?.name || competition;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <h1 className="page-title" style={{ margin: 0 }}>Dashboard</h1>
        <select
          value={competition}
          onChange={(e) => setCompetition(e.target.value)}
          style={{ fontSize: 14, padding: '6px 10px', width: 'auto' }}
        >
          {COMPETITIONS.map((c) => (
            <option key={c.code} value={c.code}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* Stat cards */}
      <div className="card-grid" style={{ marginBottom: 24 }}>
        <div className="card stat-card">
          <div className="stat-value">{clubsLoading ? '…' : clubs.length}</div>
          <div className="stat-label">Clubs</div>
        </div>
        <div className="card stat-card">
          <div className="stat-value">{clubsLoading ? '…' : totalPlayers}</div>
          <div className="stat-label">Players</div>
        </div>
        <div className="card stat-card">
          <div className="stat-value">{matchesLoading ? '…' : matches.length}</div>
          <div className="stat-label">Recent Results</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Top Scorers */}
        <div className="card">
          <h3 style={{ marginBottom: 16, fontWeight: 600 }}>Top Scorers — {compName}</h3>
          {scorersLoading && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading…</p>}
          {!scorersLoading && scorers.length === 0 && (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No data available.</p>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>Player</th><th>Club</th><th>G</th><th>A</th></tr>
              </thead>
              <tbody>
                {scorers.map((s, i) => (
                  <tr key={s.apiId ?? i}>
                    <td style={{ color: 'var(--text-muted)', width: 28 }}>{i + 1}</td>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <ClubLogo logo={s.teamLogo} name={s.teamName} size={20} />
                        <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{s.teamName}</span>
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--accent)' }}>{s.goals}</td>
                    <td style={{ color: 'var(--accent2)' }}>{s.assists ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Results */}
        <div className="card">
          <h3 style={{ marginBottom: 16, fontWeight: 600 }}>Recent Results — {compName}</h3>
          {matchesLoading && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading…</p>}
          {!matchesLoading && matches.length === 0 && (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No recent results.</p>
          )}
          {matches.map((m, i) => (
            <div
              key={m.apiId ?? i}
              className="match-card"
              style={{ marginBottom: 8, padding: '10px 14px' }}
            >
              <div
                className="team home"
                style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}
              >
                <span style={{ fontSize: 13 }}>{m.homeTeam}</span>
                <ClubLogo logo={m.homeTeamLogo} name={m.homeTeam} size={24} />
              </div>
              <div className="score" style={{ minWidth: 56, textAlign: 'center' }}>
                {m.homeScore} – {m.awayScore}
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{m.date}</div>
              </div>
              <div className="team" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ClubLogo logo={m.awayTeamLogo} name={m.awayTeam} size={24} />
                <span style={{ fontSize: 13 }}>{m.awayTeam}</span>
              </div>
            </div>
          ))}
        </div>

      </div>

      {/* Clubs strip */}
      <div className="card" style={{ marginTop: 24 }}>
        <h3 style={{ marginBottom: 16, fontWeight: 600 }}>Clubs — {compName}</h3>
        {clubsLoading && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading…</p>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
          {clubs.map((c) => (
            <div
              key={c.apiId}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 68 }}
            >
              <ClubLogo logo={c.logo} name={c.name} size={44} />
              <span style={{ fontSize: 11, textAlign: 'center', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                {c.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

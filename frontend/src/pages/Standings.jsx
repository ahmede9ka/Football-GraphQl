import React, { useState } from 'react';
import { useQuery } from '@apollo/client';
import { GET_LIVE_STANDINGS } from '../graphql/operations';

const COMPETITIONS = [
  { code: 'PL',  name: 'Premier League' },
  { code: 'BL1', name: 'Bundesliga' },
  { code: 'SA',  name: 'Serie A' },
  { code: 'PD',  name: 'La Liga' },
  { code: 'FL1', name: 'Ligue 1' },
  { code: 'CL',  name: 'Champions League' },
];

function ClubLogo({ logo, name, size = 22 }) {
  if (!logo) return <div style={{ width: size, height: size }} />;
  return (
    <img src={logo} alt={name}
      style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0 }}
      onError={(e) => { e.target.style.display = 'none'; }}
    />
  );
}

// Coloured form indicator: W / D / L
function FormBadge({ result }) {
  const map = {
    W: { bg: '#dcfce7', color: '#15803d' },
    D: { bg: '#f1f5f9', color: '#64748b' },
    L: { bg: '#fee2e2', color: '#b91c1c' },
  };
  const s = map[result] || map.D;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 20, height: 20, borderRadius: 4,
      background: s.bg, color: s.color,
      fontSize: 11, fontWeight: 700,
    }}>{result}</span>
  );
}

function FormString({ form }) {
  if (!form) return <span style={{ color: 'var(--text-muted)' }}>—</span>;
  return (
    <div style={{ display: 'flex', gap: 2 }}>
      {form.split('').map((r, i) => <FormBadge key={i} result={r} />)}
    </div>
  );
}

// Row highlight based on league position (Premier League example: 1-4 = CL, 5 = EL, 18-20 = relegation)
function rowAccent(position, total) {
  if (position <= 4)             return 'rgba(37,99,235,0.05)';   // Champions League
  if (position === 5)            return 'rgba(249,115,22,0.05)';  // Europa League
  if (position >= total - 2)     return 'rgba(220,38,38,0.05)';   // Relegation
  return undefined;
}

function StandingTable({ table, title }) {
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 20 }}>
      {title && (
        <div style={{ padding: '12px 16px', fontWeight: 700, fontSize: 13, borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', letterSpacing: 0.5 }}>
          {title}
        </div>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th style={{ width: 32 }}>#</th>
              <th>Club</th>
              <th title="Played">P</th>
              <th title="Won">W</th>
              <th title="Drawn">D</th>
              <th title="Lost">L</th>
              <th title="Goals For">GF</th>
              <th title="Goals Against">GA</th>
              <th title="Goal Difference">GD</th>
              <th title="Points" style={{ color: 'var(--accent)' }}>Pts</th>
              <th>Form</th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr key={row.position} style={{ background: rowAccent(row.position, table.length) }}>
                <td style={{ fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center' }}>{row.position}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ClubLogo logo={row.teamLogo} name={row.teamName} size={22} />
                    <span style={{ fontWeight: 600 }}>{row.teamName}</span>
                  </div>
                </td>
                <td style={{ color: 'var(--text-muted)' }}>{row.playedGames}</td>
                <td style={{ color: 'var(--green)', fontWeight: 600 }}>{row.won}</td>
                <td style={{ color: 'var(--text-muted)' }}>{row.draw}</td>
                <td style={{ color: 'var(--red)' }}>{row.lost}</td>
                <td style={{ color: 'var(--text-muted)' }}>{row.goalsFor}</td>
                <td style={{ color: 'var(--text-muted)' }}>{row.goalsAgainst}</td>
                <td style={{
                  fontWeight: 600,
                  color: row.goalDifference > 0 ? 'var(--green)' : row.goalDifference < 0 ? 'var(--red)' : 'var(--text-muted)',
                }}>
                  {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                </td>
                <td style={{ fontWeight: 800, color: 'var(--accent)', fontSize: 15 }}>{row.points}</td>
                <td><FormString form={row.form} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Standings() {
  const [competition, setCompetition] = useState('PL');
  const { data, loading } = useQuery(GET_LIVE_STANDINGS, { variables: { competition } });

  const groups = data?.liveStandings || [];
  // Filter to TOTAL standings only (skip HOME/AWAY duplicates if present)
  const totalGroups = groups.filter((g) => g.type === 'TOTAL');
  const compName = COMPETITIONS.find((c) => c.code === competition)?.name || competition;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <h1 className="page-title" style={{ margin: 0 }}>Standings</h1>
        <select value={competition} onChange={(e) => setCompetition(e.target.value)}
          style={{ fontSize: 14, padding: '6px 10px', width: 'auto' }}>
          {COMPETITIONS.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
        {[
          { color: 'rgba(37,99,235,0.15)', label: 'Champions League' },
          { color: 'rgba(249,115,22,0.15)', label: 'Europa League' },
          { color: 'rgba(220,38,38,0.15)', label: 'Relegation' },
        ].map((l) => (
          <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
            <div style={{ width: 12, height: 12, borderRadius: 3, background: l.color, border: '1px solid var(--border)' }} />
            {l.label}
          </div>
        ))}
      </div>

      {loading && <p style={{ color: 'var(--text-muted)' }}>Loading from API…</p>}
      {!loading && groups.length === 0 && (
        <p style={{ color: 'var(--text-muted)' }}>No standings available.</p>
      )}

      {totalGroups.map((g, i) => (
        <StandingTable
          key={i}
          table={g.table}
          title={g.group ? `Group ${g.group}` : null}
        />
      ))}
    </div>
  );
}

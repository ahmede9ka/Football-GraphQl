import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client';
import {
  GET_LIVE_COMPETITION_MATCHES, GET_LIVE_RECENT_MATCHES,
  GET_LIVE_COMPETITION_INFO, GET_LIVE_MATCHDAY,
  GET_DB_MATCHES, GET_DB_CLUBS,
  CREATE_MATCH, UPDATE_MATCH, DELETE_MATCH,
  MATCH_UPDATED_SUB,
} from '../graphql/operations';
import Modal from '../components/Modal';

const COMPETITIONS = [
  { code: 'recent', name: 'Recent (last 7 days)' },
  { code: 'PL',     name: 'Premier League' },
  { code: 'BL1',    name: 'Bundesliga' },
  { code: 'SA',     name: 'Serie A' },
  { code: 'PD',     name: 'La Liga' },
  { code: 'FL1',    name: 'Ligue 1' },
  { code: 'CL',     name: 'Champions League' },
];

const STATUS_FILTER = ['All', 'Scheduled', 'Live', 'Finished'];
const STATUS_CLASS  = { Finished: 'badge-finished', Scheduled: 'badge-scheduled', Live: 'badge-live' };
const EMPTY_FORM    = { homeClubId: '', awayClubId: '', date: '', competition: 'League', status: 'Scheduled', homeScore: '0', awayScore: '0' };

function ClubLogo({ logo, name, size = 30 }) {
  if (!logo) return <div style={{ width: size, height: size }} />;
  return (
    <img src={logo} alt={name}
      style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0 }}
      onError={(e) => { e.target.style.display = 'none'; }}
    />
  );
}
function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <line x1="8" y1="2" x2="8" y2="14" /><line x1="2" y1="8" x2="14" y2="8" />
    </svg>
  );
}

function MatchCard({ homeTeam, homeTeamLogo, awayTeam, awayTeamLogo, homeScore, awayScore, date, competition, status, actions }) {
  const scoreStr = (homeScore != null && awayScore != null) ? `${homeScore} – ${awayScore}` : 'vs';
  return (
    <div className="match-card">
      <div className="team home" style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end' }}>
        <span>{homeTeam}</span>
        <ClubLogo logo={homeTeamLogo} name={homeTeam} size={28} />
      </div>
      <div style={{ textAlign: 'center', minWidth: 100 }}>
        <div className="score">{scoreStr}</div>
        <div className="meta">{date}{competition ? ` · ${competition}` : ''}</div>
        <div style={{ marginTop: 4 }}><span className={`badge ${STATUS_CLASS[status] || ''}`}>{status}</span></div>
        {actions && <div style={{ marginTop: 6, display: 'flex', gap: 4, justifyContent: 'center' }}>{actions}</div>}
      </div>
      <div className="team" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ClubLogo logo={awayTeamLogo} name={awayTeam} size={28} />
        <span>{awayTeam}</span>
      </div>
    </div>
  );
}

export default function Matches() {
  const [competition, setCompetition]   = useState('recent');
  const [statusFilter, setStatusFilter] = useState('All');
  const [matchdayMode, setMatchdayMode] = useState(false);
  const [matchday, setMatchday]         = useState(null); // null = not yet loaded

  // DB state
  const [dbPage, setDbPage]         = useState(1);
  const [modal, setModal]           = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm]             = useState(EMPTY_FORM);
  const [toast, setToast]           = useState('');

  const isRecent    = competition === 'recent';
  const showMatchday = !isRecent && matchdayMode;

  // Competition info (current matchday)
  const { data: infoData } = useQuery(GET_LIVE_COMPETITION_INFO, {
    variables: { competition },
    skip: isRecent,
  });

  // Initialise matchday from API when competition changes
  useEffect(() => {
    const md = infoData?.liveCompetitionInfo?.currentMatchday;
    if (md != null) setMatchday(md);
  }, [infoData]);

  // Reset matchday mode when switching to recent
  useEffect(() => {
    if (isRecent) setMatchdayMode(false);
  }, [isRecent]);

  // Live match queries
  const { data: recentData, loading: recentLoading } = useQuery(GET_LIVE_RECENT_MATCHES, {
    variables: { days: 7, limit: 60 }, skip: !isRecent,
  });
  const { data: compData, loading: compLoading } = useQuery(GET_LIVE_COMPETITION_MATCHES, {
    variables: { competition }, skip: isRecent || showMatchday,
  });
  const { data: matchdayData, loading: matchdayLoading } = useQuery(GET_LIVE_MATCHDAY, {
    variables: { competition, matchday: matchday ?? 1 },
    skip: !showMatchday || matchday == null,
  });

  // DB
  const { data: dbData, loading: dbLoading, refetch } = useQuery(GET_DB_MATCHES, { variables: { page: dbPage, limit: 8 } });
  const { data: dbClubsData } = useQuery(GET_DB_CLUBS, { variables: { limit: 100 } });
  const [createMatch] = useMutation(CREATE_MATCH);
  const [updateMatch] = useMutation(UPDATE_MATCH);
  const [deleteMatch] = useMutation(DELETE_MATCH);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  // Subscriptions
  useSubscription(MATCH_UPDATED_SUB, {
    onData: ({ data }) => {
      const m = data.data?.matchUpdated;
      if (m) { showToast(`Match updated: ${m.homeClub.name} vs ${m.awayClub.name}`); refetch(); }
    },
  });

  const loading = isRecent ? recentLoading : showMatchday ? matchdayLoading : compLoading;
  let rawMatches = [];
  if (isRecent)       rawMatches = recentData?.liveRecentMatches || [];
  else if (showMatchday) rawMatches = matchdayData?.liveMatchday || [];
  else                rawMatches = compData?.liveCompetitionMatches || [];

  const liveMatches = statusFilter === 'All' ? rawMatches : rawMatches.filter((m) => m.status === statusFilter);
  const byDate = liveMatches.reduce((acc, m) => {
    const d = m.date || 'TBD';
    if (!acc[d]) acc[d] = [];
    acc[d].push(m);
    return acc;
  }, {});
  const dates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));

  const dbClubs   = dbClubsData?.clubs?.items || [];
  const dbMatches = dbData?.matches;
  const compInfo  = infoData?.liveCompetitionInfo;

  const openAdd = () => { setForm(EMPTY_FORM); setEditTarget(null); setModal('add'); };
  const openEdit = (m) => {
    setForm({
      homeClubId: String(m.homeClub.id), awayClubId: String(m.awayClub.id),
      date: m.date, competition: m.competition, status: m.status,
      homeScore: String(m.homeScore), awayScore: String(m.awayScore),
    });
    setEditTarget(m); setModal('edit');
  };
  const closeModal = () => { setModal(null); setEditTarget(null); };

  const handleSave = async (e) => {
    e.preventDefault();
    const input = {
      homeClubId: parseInt(form.homeClubId), awayClubId: parseInt(form.awayClubId),
      date: form.date, competition: form.competition, status: form.status,
      homeScore: parseInt(form.homeScore) || 0, awayScore: parseInt(form.awayScore) || 0,
    };
    try {
      if (modal === 'edit') { await updateMatch({ variables: { id: editTarget.id, input } }); showToast('Match updated'); }
      else                  { await createMatch({ variables: { input } }); showToast('Match added to database'); }
      closeModal(); refetch();
    } catch (err) { showToast(`Error: ${err.message}`); }
  };

  const handleDelete = async (m) => {
    if (!window.confirm(`Delete ${m.homeClub.name} vs ${m.awayClub.name}?`)) return;
    try { await deleteMatch({ variables: { id: m.id } }); showToast('Match deleted'); refetch(); }
    catch (err) { showToast(`Error: ${err.message}`); }
  };

  return (
    <div>
      {/* Header controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Matches</h1>
        <select value={competition} onChange={(e) => { setCompetition(e.target.value); setMatchday(null); }}
          style={{ fontSize: 14, padding: '6px 10px', width: 'auto' }}>
          {COMPETITIONS.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          style={{ fontSize: 13, padding: '6px 10px', width: 'auto' }}>
          {STATUS_FILTER.map((s) => <option key={s}>{s}</option>)}
        </select>
        {!isRecent && (
          <button
            className={`btn btn-sm ${matchdayMode ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMatchdayMode((v) => !v)}
          >
            By Matchday
          </button>
        )}
      </div>

      {/* Matchday navigator */}
      {showMatchday && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <button className="btn btn-ghost btn-sm" disabled={matchday <= 1}
            onClick={() => setMatchday((d) => d - 1)}>←</button>
          <span style={{ fontWeight: 700, fontSize: 15 }}>
            Matchday {matchday}
            {compInfo?.currentMatchday === matchday && (
              <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>CURRENT</span>
            )}
          </span>
          <button className="btn btn-ghost btn-sm" onClick={() => setMatchday((d) => d + 1)}>→</button>
          {compInfo && (
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Season {compInfo.seasonStart?.slice(0, 4)}/{compInfo.seasonEnd?.slice(2, 4)}
            </span>
          )}
        </div>
      )}

      {/* Live matches */}
      {loading && <p style={{ color: 'var(--text-muted)' }}>Loading from API…</p>}
      {!loading && liveMatches.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No matches found.</p>}

      {dates.map((date) => (
        <div key={date} style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 }}>
            {date}
          </div>
          {byDate[date].map((m, i) => (
            <MatchCard key={m.apiId ?? `${date}-${i}`}
              homeTeam={m.homeTeam} homeTeamLogo={m.homeTeamLogo}
              awayTeam={m.awayTeam} awayTeamLogo={m.awayTeamLogo}
              homeScore={m.homeScore} awayScore={m.awayScore}
              date={m.date} competition={m.competition} status={m.status}
            />
          ))}
        </div>
      ))}

      {/* DB section */}
      <div className="section-divider" />
      <div className="section-header">
        <h2>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/></svg>
          My Matches (Database)
        </h2>
        <button className="btn btn-primary btn-sm" onClick={openAdd}><PlusIcon /> Add Match</button>
      </div>

      {dbLoading && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading…</p>}
      {!dbLoading && dbMatches?.items.length === 0 && (
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          No matches in the database yet.
          {dbClubs.length === 0 && ' Add clubs first so you can pick teams.'}
        </p>
      )}

      {dbMatches?.items.map((m) => (
        <MatchCard key={m.id}
          homeTeam={m.homeClub.name} homeTeamLogo={m.homeClub.logo}
          awayTeam={m.awayClub.name} awayTeamLogo={m.awayClub.logo}
          homeScore={m.homeScore} awayScore={m.awayScore}
          date={m.date} competition={m.competition} status={m.status}
          actions={<>
            <button className="btn btn-ghost btn-sm" onClick={() => openEdit(m)}>Edit</button>
            <button className="btn btn-danger btn-sm" onClick={() => handleDelete(m)}>Delete</button>
          </>}
        />
      ))}

      {dbMatches?.totalPages > 1 && (
        <div className="pagination">
          <button className="btn btn-ghost btn-sm" disabled={dbPage <= 1} onClick={() => setDbPage((p) => p - 1)}>← Prev</button>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Page {dbMatches.page} of {dbMatches.totalPages}</span>
          <button className="btn btn-ghost btn-sm" disabled={dbPage >= dbMatches.totalPages} onClick={() => setDbPage((p) => p + 1)}>Next →</button>
        </div>
      )}

      {/* Modal */}
      {modal && (
        <Modal title={modal === 'edit' ? 'Edit Match' : 'Add Match'} onClose={closeModal}>
          {dbClubs.length === 0 ? (
            <div>
              <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>Add clubs to the database first before adding matches.</p>
              <div className="modal-footer"><button className="btn btn-ghost" onClick={closeModal}>Close</button></div>
            </div>
          ) : (
            <form onSubmit={handleSave}>
              <div className="form-row">
                <div className="form-group">
                  <label>Home Club *</label>
                  <select required value={form.homeClubId} onChange={(e) => setForm({ ...form, homeClubId: e.target.value })}>
                    <option value="">Select…</option>
                    {dbClubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Away Club *</label>
                  <select required value={form.awayClubId} onChange={(e) => setForm({ ...form, awayClubId: e.target.value })}>
                    <option value="">Select…</option>
                    {dbClubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Date *</label>
                  <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Competition</label>
                  <input value={form.competition} onChange={(e) => setForm({ ...form, competition: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Home Score</label>
                  <input type="number" min="0" value={form.homeScore} onChange={(e) => setForm({ ...form, homeScore: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Away Score</label>
                  <input type="number" min="0" value={form.awayScore} onChange={(e) => setForm({ ...form, awayScore: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option>Scheduled</option><option>Live</option><option>Finished</option>
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary">{modal === 'edit' ? 'Save Changes' : 'Add Match'}</button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

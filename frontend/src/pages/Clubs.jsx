import React, { useState } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client';
import {
  GET_LIVE_CLUBS, GET_DB_CLUBS, GET_LIVE_TEAM_MATCHES,
  CREATE_CLUB, UPDATE_CLUB, DELETE_CLUB,
  CLUB_CREATED_SUB,
} from '../graphql/operations';
import Modal from '../components/Modal';

const COMPETITIONS = [
  { code: 'PL',  name: 'Premier League' },
  { code: 'BL1', name: 'Bundesliga' },
  { code: 'SA',  name: 'Serie A' },
  { code: 'PD',  name: 'La Liga' },
  { code: 'FL1', name: 'Ligue 1' },
  { code: 'CL',  name: 'Champions League' },
];

const POS_CLASS = { Goalkeeper: 'badge-gk', Defender: 'badge-def', Midfielder: 'badge-mid', Forward: 'badge-fwd' };

const EMPTY_FORM = { name: '', country: '', league: '', founded: '', stadium: '', logo: '' };

function ClubLogo({ logo, name, size = 36 }) {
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

export default function Clubs() {
  // Live API state
  const [competition, setCompetition] = useState('PL');
  const [selectedId, setSelectedId]   = useState(null);
  const [search, setSearch]           = useState('');

  // DB state
  const [dbPage, setDbPage]     = useState(1);
  const [modal, setModal]       = useState(null); // null | 'add' | 'edit'
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm]         = useState(EMPTY_FORM);
  const [toast, setToast]       = useState('');

  // Queries
  const { data: liveData, loading: liveLoading } = useQuery(GET_LIVE_CLUBS, { variables: { competition } });
  const { data: dbData, loading: dbLoading, refetch } = useQuery(GET_DB_CLUBS, { variables: { page: dbPage, limit: 8 } });

  // Mutations
  const [createClub] = useMutation(CREATE_CLUB);
  const [updateClub] = useMutation(UPDATE_CLUB);
  const [deleteClub] = useMutation(DELETE_CLUB);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  // Subscriptions
  useSubscription(CLUB_CREATED_SUB, {
    onData: ({ data }) => {
      const c = data.data?.clubCreated;
      if (c) { showToast(`New club added: ${c.name}`); refetch(); }
    },
  });

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setEditTarget(null);
    setModal('add');
  };

  const openEdit = (club) => {
    setForm({
      name: club.name, country: club.country, league: club.league,
      founded: club.founded ?? '', stadium: club.stadium ?? '', logo: club.logo ?? '',
    });
    setEditTarget(club);
    setModal('edit');
  };

  const closeModal = () => { setModal(null); setEditTarget(null); };

  const handleSave = async (e) => {
    e.preventDefault();
    const input = {
      name: form.name, country: form.country, league: form.league,
      founded: form.founded ? parseInt(form.founded) : null,
      stadium: form.stadium || null,
      logo: form.logo || null,
    };
    try {
      if (modal === 'edit') {
        await updateClub({ variables: { id: editTarget.id, input } });
        showToast('Club updated');
      } else {
        await createClub({ variables: { input } });
        showToast('Club added to database');
      }
      closeModal();
      refetch();
    } catch (err) { showToast(`Error: ${err.message}`); }
  };

  const handleDelete = async (club) => {
    if (!window.confirm(`Delete "${club.name}" from the database?`)) return;
    try {
      await deleteClub({ variables: { id: club.id } });
      showToast('Club deleted');
      refetch();
    } catch (err) { showToast(`Error: ${err.message}`); }
  };

  const allLive  = liveData?.liveClubs || [];
  const filtered = search ? allLive.filter((c) => c.name.toLowerCase().includes(search.toLowerCase())) : allLive;
  const selected = filtered.find((c) => c.apiId === selectedId) || null;

  // Team fixtures query — runs only when a club is selected
  // selectedId is already the apiId, so no need to reference `selected` inside the hook
  const { data: teamMatchesData, loading: teamMatchesLoading } = useQuery(GET_LIVE_TEAM_MATCHES, {
    variables: { teamId: selectedId, limit: 10 },
    skip: !selectedId,
  });
  const dbClubs  = dbData?.clubs;

  return (
    <div>
      {/* ── API section header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Clubs</h1>
        <select value={competition} onChange={(e) => { setCompetition(e.target.value); setSelectedId(null); }}
          style={{ fontSize: 14, padding: '6px 10px', width: 'auto' }}>
          {COMPETITIONS.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <input placeholder="Search…" value={search}
          onChange={(e) => { setSearch(e.target.value); setSelectedId(null); }}
          style={{ fontSize: 13, padding: '6px 10px', width: 200 }}
        />
      </div>

      {liveLoading && <p style={{ color: 'var(--text-muted)' }}>Loading from API…</p>}

      {/* ── API clubs list + detail ── */}
      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 1fr' : '1fr', gap: 16 }}>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th></th><th>Club</th><th>Country</th><th>Founded</th><th>Stadium</th></tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.apiId}
                    onClick={() => setSelectedId(selected?.apiId === c.apiId ? null : c.apiId)}
                    style={{ cursor: 'pointer', background: selected?.apiId === c.apiId ? 'var(--sidebar-active-bg)' : undefined }}
                  >
                    <td style={{ width: 48, paddingRight: 0 }}><ClubLogo logo={c.logo} name={c.name} size={30} /></td>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{c.country}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{c.founded || '—'}</td>
                    <td style={{ color: 'var(--text-muted)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.stadium || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {selected && (
          <div>
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 4 }}>
                <ClubLogo logo={selected.logo} name={selected.name} size={60} />
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 700 }}>{selected.name}</h2>
                  <p style={{ color: 'var(--accent)', fontWeight: 600, fontSize: 13, marginTop: 2 }}>{selected.league}</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    {selected.country}{selected.founded ? ` · Est. ${selected.founded}` : ''}
                  </p>
                  {selected.stadium && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>🏟 {selected.stadium}</p>}
                </div>
              </div>
            </div>
            {selected.squad?.length > 0 && (
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '14px 16px 0', fontWeight: 700, fontSize: 14 }}>
                  Squad ({selected.squad.length})
                </div>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>#</th><th>Name</th><th>Position</th><th>Age</th><th>Nationality</th></tr></thead>
                    <tbody>
                      {selected.squad.map((p) => (
                        <tr key={p.apiId}>
                          <td style={{ color: 'var(--text-muted)', width: 32 }}>{p.number || '—'}</td>
                          <td style={{ fontWeight: 500 }}>{p.name}</td>
                          <td><span className={`badge ${POS_CLASS[p.position] || ''}`}>{p.position}</span></td>
                          <td style={{ color: 'var(--text-muted)' }}>{p.age || '—'}</td>
                          <td style={{ color: 'var(--text-muted)' }}>{p.nationality}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Team fixtures */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '14px 16px', fontWeight: 700, fontSize: 14, borderBottom: '1px solid var(--border)' }}>
                Fixtures &amp; Results
              </div>
              {teamMatchesLoading && <p style={{ padding: 16, color: 'var(--text-muted)', fontSize: 13 }}>Loading…</p>}
              {!teamMatchesLoading && (teamMatchesData?.liveTeamMatches || []).length === 0 && (
                <p style={{ padding: 16, color: 'var(--text-muted)', fontSize: 13 }}>No fixtures found.</p>
              )}
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Date</th><th>Home</th><th></th><th>Away</th><th>Competition</th><th>Status</th></tr></thead>
                  <tbody>
                    {(teamMatchesData?.liveTeamMatches || []).map((m, i) => (
                      <tr key={m.apiId ?? i}>
                        <td style={{ color: 'var(--text-muted)', fontSize: 12, whiteSpace: 'nowrap' }}>{m.date}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                            <span style={{ fontSize: 13, fontWeight: m.homeTeam === selected.name ? 700 : 400 }}>{m.homeTeam}</span>
                            <ClubLogo logo={m.homeTeamLogo} name={m.homeTeam} size={18} />
                          </div>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 700, fontSize: 14, color: 'var(--text)', minWidth: 48 }}>
                          {m.homeScore != null && m.awayScore != null ? `${m.homeScore} – ${m.awayScore}` : 'vs'}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <ClubLogo logo={m.awayTeamLogo} name={m.awayTeam} size={18} />
                            <span style={{ fontSize: 13, fontWeight: m.awayTeam === selected.name ? 700 : 400 }}>{m.awayTeam}</span>
                          </div>
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{m.competition}</td>
                        <td><span className={`badge badge-${m.status?.toLowerCase()}`}>{m.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── DB section ── */}
      <div className="section-divider" />
      <div className="section-header">
        <h2>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/></svg>
          My Clubs (Database)
        </h2>
        <button className="btn btn-primary btn-sm" onClick={openAdd}>
          <PlusIcon /> Add Club
        </button>
      </div>

      {dbLoading && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading…</p>}
      {!dbLoading && dbClubs?.items.length === 0 && (
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No clubs in the database yet. Use the button above to add one.</p>
      )}

      {dbClubs?.items.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th></th><th>Club</th><th>Country</th><th>League</th><th>Founded</th><th>Stadium</th><th></th></tr>
              </thead>
              <tbody>
                {dbClubs.items.map((c) => (
                  <tr key={c.id}>
                    <td style={{ width: 44 }}><ClubLogo logo={c.logo} name={c.name} size={28} /></td>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{c.country}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{c.league}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{c.founded || '—'}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{c.stadium || '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(c)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {dbClubs.totalPages > 1 && (
            <div className="pagination">
              <button className="btn btn-ghost btn-sm" disabled={dbPage <= 1} onClick={() => setDbPage((p) => p - 1)}>← Prev</button>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Page {dbClubs.page} of {dbClubs.totalPages}</span>
              <button className="btn btn-ghost btn-sm" disabled={dbPage >= dbClubs.totalPages} onClick={() => setDbPage((p) => p + 1)}>Next →</button>
            </div>
          )}
        </div>
      )}

      {/* ── Modal ── */}
      {modal && (
        <Modal title={modal === 'edit' ? `Edit — ${editTarget?.name}` : 'Add Club'} onClose={closeModal}>
          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group">
                <label>Name *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="FC Barcelona" />
              </div>
              <div className="form-group">
                <label>Country *</label>
                <input required value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Spain" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>League *</label>
                <input required value={form.league} onChange={(e) => setForm({ ...form, league: e.target.value })} placeholder="La Liga" />
              </div>
              <div className="form-group">
                <label>Founded</label>
                <input type="number" value={form.founded} onChange={(e) => setForm({ ...form, founded: e.target.value })} placeholder="1899" />
              </div>
            </div>
            <div className="form-group">
              <label>Stadium</label>
              <input value={form.stadium} onChange={(e) => setForm({ ...form, stadium: e.target.value })} placeholder="Camp Nou" />
            </div>
            <div className="form-group">
              <label>Logo URL</label>
              <input value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} placeholder="https://…" />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={closeModal}>Cancel</button>
              <button type="submit" className="btn btn-primary">{modal === 'edit' ? 'Save Changes' : 'Add Club'}</button>
            </div>
          </form>
        </Modal>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

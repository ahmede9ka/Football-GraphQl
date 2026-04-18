import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client';
import {
  GET_LIVE_CLUBS, GET_DB_PLAYERS, GET_DB_CLUBS,
  GET_LIVE_PLAYER_DETAIL,
  CREATE_PLAYER, UPDATE_PLAYER, DELETE_PLAYER,
  PLAYER_CREATED_SUB, PLAYER_UPDATED_SUB, PLAYER_DELETED_SUB,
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

const POSITIONS    = ['All', 'Goalkeeper', 'Defender', 'Midfielder', 'Forward'];
const POS_CLASS    = { Goalkeeper: 'badge-gk', Defender: 'badge-def', Midfielder: 'badge-mid', Forward: 'badge-fwd' };
const EMPTY_FORM   = { name: '', position: 'Forward', nationality: '', age: '', number: '', goals: '', assists: '', clubId: '' };
const PAGE_SIZE    = 20;

function avatarColor(name) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return `hsl(${Math.abs(h) % 360}, 55%, 38%)`;
}
function Avatar({ name, size = 34 }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: avatarColor(name), color: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.36, fontWeight: 700, flexShrink: 0,
    }}>{initials}</div>
  );
}
function ClubLogo({ logo, name, size = 20 }) {
  if (!logo) return null;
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

export default function Players() {
  // Live browse state
  const [competition, setCompetition] = useState('PL');
  const [posFilter, setPosFilter]     = useState('All');
  const [clubFilter, setClubFilter]   = useState('');
  const [search, setSearch]           = useState('');
  const [page, setPage]               = useState(1);

  // DB / modal state
  const [dbPage, setDbPage]         = useState(1);
  const [modal, setModal]           = useState(null); // null | 'add' | 'edit' | 'detail'
  const [editTarget, setEditTarget] = useState(null);
  const [detailId, setDetailId]     = useState(null); // apiId of player to view
  const [form, setForm]             = useState(EMPTY_FORM);
  const [toast, setToast]           = useState('');

  // Queries
  const { data: liveData, loading: liveLoading } = useQuery(GET_LIVE_CLUBS, { variables: { competition } });
  const { data: playerDetailData, loading: detailLoading } = useQuery(GET_LIVE_PLAYER_DETAIL, {
    variables: { playerId: detailId },
    skip: detailId == null,
  });
  const { data: dbPlayersData, loading: dbLoading, refetch } = useQuery(GET_DB_PLAYERS, { variables: { page: dbPage, limit: 10 } });
  const { data: dbClubsData }                          = useQuery(GET_DB_CLUBS, { variables: { limit: 100 } });

  // Mutations
  const [createPlayer] = useMutation(CREATE_PLAYER);
  const [updatePlayer] = useMutation(UPDATE_PLAYER);
  const [deletePlayer] = useMutation(DELETE_PLAYER);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  // Subscriptions
  useSubscription(PLAYER_CREATED_SUB, {
    onData: ({ data }) => {
      const p = data.data?.playerCreated;
      if (p) { showToast(`New player added: ${p.name}`); refetch(); }
    },
  });
  useSubscription(PLAYER_UPDATED_SUB, {
    onData: ({ data }) => {
      const p = data.data?.playerUpdated;
      if (p) { showToast(`Player updated: ${p.name}`); refetch(); }
    },
  });
  useSubscription(PLAYER_DELETED_SUB, {
    onData: () => { showToast('A player was deleted'); refetch(); },
  });

  // Flatten API squads
  const allPlayers = useMemo(() => {
    const list = [];
    for (const club of (liveData?.liveClubs || [])) {
      for (const p of (club.squad || [])) {
        list.push({ ...p, clubName: club.name, clubLogo: club.logo, clubApiId: club.apiId });
      }
    }
    return list;
  }, [liveData]);

  const filtered = useMemo(() => {
    let list = allPlayers;
    if (posFilter !== 'All')  list = list.filter((p) => p.position === posFilter);
    if (clubFilter)            list = list.filter((p) => String(p.clubApiId) === clubFilter);
    if (search)                list = list.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
    return list;
  }, [allPlayers, posFilter, clubFilter, search]);

  const totalPages  = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible     = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const liveClubs   = liveData?.liveClubs || [];
  const dbClubs     = dbClubsData?.clubs?.items || [];

  const resetPage = () => setPage(1);

  const openDetail = (apiId) => { setDetailId(apiId); setModal('detail'); };

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setEditTarget(null);
    setModal('add');
  };
  const openEdit = (p) => {
    setForm({
      name: p.name, position: p.position, nationality: p.nationality,
      age: p.age ?? '', number: p.number ?? '',
      goals: p.goals ?? '', assists: p.assists ?? '',
      clubId: p.club?.id ?? '',
    });
    setEditTarget(p);
    setModal('edit');
  };
  const closeModal = () => { setModal(null); setEditTarget(null); };

  const handleSave = async (e) => {
    e.preventDefault();
    const input = {
      name: form.name, position: form.position, nationality: form.nationality,
      age:      form.age      ? parseInt(form.age)      : null,
      number:   form.number   ? parseInt(form.number)   : null,
      goals:    form.goals    !== '' ? parseInt(form.goals)   : 0,
      assists:  form.assists  !== '' ? parseInt(form.assists) : 0,
      clubId:   form.clubId   ? parseInt(form.clubId)   : null,
    };
    try {
      if (modal === 'edit') {
        await updatePlayer({ variables: { id: editTarget.id, input } });
        showToast('Player updated');
      } else {
        await createPlayer({ variables: { input } });
        showToast('Player added to database');
      }
      closeModal();
      refetch();
    } catch (err) { showToast(`Error: ${err.message}`); }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete "${p.name}" from the database?`)) return;
    try {
      await deletePlayer({ variables: { id: p.id } });
      showToast('Player deleted');
      refetch();
    } catch (err) { showToast(`Error: ${err.message}`); }
  };

  const dbPlayers = dbPlayersData?.players;

  return (
    <div>
      {/* ── Live browse header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <h1 className="page-title" style={{ margin: 0 }}>Players</h1>
        <select value={competition}
          onChange={(e) => { setCompetition(e.target.value); setClubFilter(''); resetPage(); }}
          style={{ fontSize: 13, padding: '6px 10px', width: 'auto' }}>
          {COMPETITIONS.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </div>

      {/* Filters */}
      <div className="filters">
        <div className="form-group">
          <label>Position</label>
          <select value={posFilter} onChange={(e) => { setPosFilter(e.target.value); resetPage(); }}>
            {POSITIONS.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Club</label>
          <select value={clubFilter} onChange={(e) => { setClubFilter(e.target.value); resetPage(); }}>
            <option value="">All clubs</option>
            {liveClubs.map((c) => <option key={c.apiId} value={String(c.apiId)}>{c.name}</option>)}
          </select>
        </div>
        <div className="form-group" style={{ flex: 1 }}>
          <label>Search</label>
          <input placeholder="Player name…" value={search} onChange={(e) => { setSearch(e.target.value); resetPage(); }} />
        </div>
      </div>

      {liveLoading && <p style={{ color: 'var(--text-muted)' }}>Loading from API…</p>}

      {/* ── Live players table ── */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th></th><th>Player</th><th>Position</th><th>Nationality</th><th>Club</th><th>Age</th><th>#</th></tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.apiId} onClick={() => p.apiId && openDetail(p.apiId)}
                  style={{ cursor: p.apiId ? 'pointer' : 'default' }}
                  title={p.apiId ? 'Click for player profile' : undefined}
                >
                  <td style={{ width: 48 }}><Avatar name={p.name} size={32} /></td>
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td><span className={`badge ${POS_CLASS[p.position] || ''}`}>{p.position}</span></td>
                  <td style={{ color: 'var(--text-muted)' }}>{p.nationality}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ClubLogo logo={p.clubLogo} name={p.clubName} size={18} />
                      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{p.clubName}</span>
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-muted)' }}>{p.age || '—'}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{p.number || '—'}</td>
                </tr>
              ))}
              {!liveLoading && visible.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>No players found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > PAGE_SIZE && (
          <div className="pagination">
            <button className="btn btn-ghost btn-sm" disabled={currentPage <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Page {currentPage} of {totalPages} · {filtered.length} players</span>
            <button className="btn btn-ghost btn-sm" disabled={currentPage >= totalPages} onClick={() => setPage((p) => p + 1)}>Next →</button>
          </div>
        )}
      </div>

      {/* ── DB section ── */}
      <div className="section-divider" />
      <div className="section-header">
        <h2>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/></svg>
          My Players (Database)
        </h2>
        <button className="btn btn-primary btn-sm" onClick={openAdd}>
          <PlusIcon /> Add Player
        </button>
      </div>

      {dbLoading && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading…</p>}
      {!dbLoading && dbPlayers?.items.length === 0 && (
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No players in the database yet.</p>
      )}

      {dbPlayers?.items.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th></th><th>Player</th><th>Position</th><th>Club</th><th>Goals</th><th>Assists</th><th></th></tr>
              </thead>
              <tbody>
                {dbPlayers.items.map((p) => (
                  <tr key={p.id}>
                    <td style={{ width: 48 }}><Avatar name={p.name} size={32} /></td>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td><span className={`badge ${POS_CLASS[p.position] || ''}`}>{p.position}</span></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <ClubLogo logo={p.club?.logo} name={p.club?.name} size={18} />
                        <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{p.club?.name || '—'}</span>
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--accent)' }}>{p.goals}</td>
                    <td style={{ color: 'var(--accent2)' }}>{p.assists}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {dbPlayers.totalPages > 1 && (
            <div className="pagination">
              <button className="btn btn-ghost btn-sm" disabled={dbPage <= 1} onClick={() => setDbPage((p) => p - 1)}>← Prev</button>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Page {dbPlayers.page} of {dbPlayers.totalPages}</span>
              <button className="btn btn-ghost btn-sm" disabled={dbPage >= dbPlayers.totalPages} onClick={() => setDbPage((p) => p + 1)}>Next →</button>
            </div>
          )}
        </div>
      )}

      {/* ── Modal ── */}
      {modal && (
        <Modal title={modal === 'edit' ? `Edit — ${editTarget?.name}` : 'Add Player'} onClose={closeModal}>
          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group">
                <label>Name *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Erling Haaland" />
              </div>
              <div className="form-group">
                <label>Nationality *</label>
                <input required value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} placeholder="Norwegian" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Position *</label>
                <select value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })}>
                  <option>Goalkeeper</option><option>Defender</option><option>Midfielder</option><option>Forward</option>
                </select>
              </div>
              <div className="form-group">
                <label>Club</label>
                <select value={form.clubId} onChange={(e) => setForm({ ...form, clubId: e.target.value })}>
                  <option value="">None</option>
                  {dbClubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Age</label>
                <input type="number" min="0" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} placeholder="24" />
              </div>
              <div className="form-group">
                <label>Shirt #</label>
                <input type="number" min="0" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} placeholder="9" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Goals</label>
                <input type="number" min="0" value={form.goals} onChange={(e) => setForm({ ...form, goals: e.target.value })} placeholder="0" />
              </div>
              <div className="form-group">
                <label>Assists</label>
                <input type="number" min="0" value={form.assists} onChange={(e) => setForm({ ...form, assists: e.target.value })} placeholder="0" />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={closeModal}>Cancel</button>
              <button type="submit" className="btn btn-primary">{modal === 'edit' ? 'Save Changes' : 'Add Player'}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Player detail modal */}
      {modal === 'detail' && (
        <Modal title="Player Profile" onClose={() => { setModal(null); setDetailId(null); }} maxWidth={440}>
          {detailLoading && <p style={{ color: 'var(--text-muted)', padding: '8px 0' }}>Loading profile…</p>}
          {!detailLoading && !playerDetailData?.livePlayerDetail && (
            <p style={{ color: 'var(--text-muted)' }}>Profile not available.</p>
          )}
          {(() => {
            const p = playerDetailData?.livePlayerDetail;
            if (!p) return null;
            const age = p.dateOfBirth
              ? Math.floor((Date.now() - new Date(p.dateOfBirth)) / (365.25 * 24 * 3600 * 1000))
              : null;
            return (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
                  <Avatar name={p.name} size={56} />
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>{p.name}</div>
                    {p.currentTeamName && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                        {p.currentTeamLogo && (
                          <img src={p.currentTeamLogo} alt={p.currentTeamName}
                            style={{ width: 20, height: 20, objectFit: 'contain' }}
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        )}
                        <span style={{ color: 'var(--accent)', fontWeight: 600, fontSize: 14 }}>{p.currentTeamName}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 20px' }}>
                  {[
                    { label: 'Position',    value: p.position },
                    { label: 'Nationality', value: p.nationality },
                    { label: 'Age',         value: age ? `${age} yrs` : null },
                    { label: 'Date of Birth', value: p.dateOfBirth },
                    { label: 'Shirt Number', value: p.shirtNumber ? `#${p.shirtNumber}` : null },
                  ].map(({ label, value }) => value ? (
                    <div key={label}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</div>
                      <div style={{ fontWeight: 600, marginTop: 2 }}>{value}</div>
                    </div>
                  ) : null)}
                </div>
                <div className="modal-footer">
                  <button className="btn btn-ghost" onClick={() => { setModal(null); setDetailId(null); }}>Close</button>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

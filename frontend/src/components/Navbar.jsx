import React from 'react';
import { NavLink } from 'react-router-dom';

const icons = {
  dashboard: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  ),
  clubs: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L3 7v5c0 5.25 3.75 10.15 9 11.25C17.25 22.15 21 17.25 21 12V7L12 2z" />
    </svg>
  ),
  players: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="7" r="4" />
      <path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      <path d="M21 21v-2a4 4 0 0 0-3-3.85" />
    </svg>
  ),
  standings: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6"  y1="20" x2="6"  y2="14" />
    </svg>
  ),
  matches: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </svg>
  ),
};

function getInitials(name = '') {
  return name.trim().slice(0, 2).toUpperCase();
}

export default function Navbar({ user, onLogout }) {
  return (
    <nav className="sidebar">
      {/* Logo */}
      <div className="logo">
        <div className="logo-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
            <path d="M2 12h20" />
          </svg>
        </div>
        <span className="logo-text">Football<span>Ahmed kallel</span></span>
      </div>

      {/* Navigation */}
      <nav>
        <div className="nav-section-label">Menu</div>
        <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>
          {icons.dashboard}
          <span>Dashboard</span>
        </NavLink>
        <NavLink to="/clubs" className={({ isActive }) => isActive ? 'active' : ''}>
          {icons.clubs}
          <span>Clubs</span>
        </NavLink>
        <NavLink to="/players" className={({ isActive }) => isActive ? 'active' : ''}>
          {icons.players}
          <span>Players</span>
        </NavLink>
        <NavLink to="/matches" className={({ isActive }) => isActive ? 'active' : ''}>
          {icons.matches}
          <span>Matches</span>
        </NavLink>
        <NavLink to="/standings" className={({ isActive }) => isActive ? 'active' : ''}>
          {icons.standings}
          <span>Standings</span>
        </NavLink>
      </nav>

      {/* User */}
      <div className="auth-section">
        <div className="user-badge">
          <div className="user-avatar">{getInitials(user.username)}</div>
          <div className="user-info">
            <div className="user-name">{user.username}</div>
            <div className="user-role">{user.role || 'User'}</div>
          </div>
        </div>
        <button
          className="btn btn-ghost btn-sm"
          style={{ width: '100%', justifyContent: 'center' }}
          onClick={onLogout}
        >
          Sign out
        </button>
      </div>
    </nav>
  );
}

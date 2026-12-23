import { NavLink } from 'react-router-dom';
import { text } from '../text/en';
import { LogoMark } from './LogoMark';

export function Header({ role, onLogout, loggingOut }) {
  const roleLabel = role ? text.roles[role] || role : null;

  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand-block">
          <LogoMark />
          <span className="brand-name">{text.appName}</span>
          {roleLabel && <span className="role-pill">{roleLabel}</span>}
        </div>
        {role === 'user' && (
          <nav className="desktop-header-nav" aria-label="Primary">
            <NavLink to="/" end className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              {text.nav.home}
            </NavLink>
            <NavLink to="/design" className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              {text.nav.design}
            </NavLink>
            <NavLink to="/fix" className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              {text.nav.fix}
            </NavLink>
            <NavLink to="/projects" className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              Projects
            </NavLink>
            <NavLink to="/requests" className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              {text.nav.requests}
            </NavLink>
          </nav>
        )}
        {onLogout && (
          <button
            type="button"
            className="btn-header-logout"
            onClick={onLogout}
            disabled={loggingOut}
          >
            {loggingOut ? text.common.loggingOut : text.common.logout}
          </button>
        )}
      </div>
    </header>
  );
}

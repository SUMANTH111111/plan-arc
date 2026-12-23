import { NavLink } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { LogoMark } from './LogoMark';

export function Header({ role, onLogout, loggingOut }) {
  const { lang, setLang, t } = useLanguage();
  const roleLabel = role ? t.roles[role] || role : null;

  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand-block">
          <LogoMark />
          <span className="brand-name">{t.appName}</span>
          {roleLabel && <span className="role-pill">{roleLabel}</span>}
        </div>
        {role === 'user' && (
          <nav className="desktop-header-nav" aria-label="Primary">
            <NavLink to="/" end className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              {t.nav.home}
            </NavLink>
            <NavLink to="/design" className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              {t.nav.design}
            </NavLink>
            <NavLink to="/fix" className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              {t.nav.fix}
            </NavLink>
            <NavLink to="/projects" className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              {t.nav.projects}
            </NavLink>
            <NavLink to="/requests" className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}>
              {t.nav.requests}
            </NavLink>
          </nav>
        )}
        <div className="header-right-actions">
          <select
            className="lang-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label="Language"
          >
            <option value="en">EN</option>
            <option value="te">తెలుగు</option>
            <option value="ta">தமிழ்</option>
          </select>
          {onLogout && (
            <button
              type="button"
              className="btn-header-logout"
              onClick={onLogout}
              disabled={loggingOut}
            >
              {loggingOut ? t.common.loggingOut : t.common.logout}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

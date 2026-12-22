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

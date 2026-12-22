import { NavLink } from 'react-router-dom';
import { text } from '../text/en';

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Primary">
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>{text.nav.home}</span>
      </NavLink>
      <NavLink
        to="/search"
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>{text.nav.search}</span>
      </NavLink>
    </nav>
  );
}

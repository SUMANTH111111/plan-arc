import { NavLink } from 'react-router-dom';
import { text } from '../text/en';

export function BottomNav({ role }) {
  if (role === 'client') {
    return (
      <nav className="bottom-nav bottom-nav-2" aria-label="Primary">
        <NavLink
          to="/provider"
          className={({ isActive }) =>
            `bottom-nav-link ${isActive ? 'is-active' : ''}`
          }
        >
          <span>{text.nav.profile}</span>
        </NavLink>
        <NavLink
          to="/requests"
          className={({ isActive }) =>
            `bottom-nav-link ${isActive ? 'is-active' : ''}`
          }
        >
          <span>{text.nav.requests}</span>
        </NavLink>
      </nav>
    );
  }

  return (
    <nav className="bottom-nav bottom-nav-3" aria-label="Primary">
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
      <NavLink
        to="/requests"
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>{text.nav.requests}</span>
      </NavLink>
    </nav>
  );
}

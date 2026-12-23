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
    <nav className="bottom-nav bottom-nav-5" aria-label="Primary">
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
        to="/design"
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>{text.nav.design}</span>
      </NavLink>
      <NavLink
        to="/fix"
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>{text.nav.fix}</span>
      </NavLink>
      <NavLink
        to="/projects"
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>Projects</span>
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

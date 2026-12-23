import { NavLink } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export function BottomNav({ role }) {
  const { t } = useLanguage();
  if (role === 'client') {
    return (
      <nav className="bottom-nav bottom-nav-2" aria-label="Primary">
        <NavLink
          to="/provider"
          className={({ isActive }) =>
            `bottom-nav-link ${isActive ? 'is-active' : ''}`
          }
        >
          <span>{t.nav.profile}</span>
        </NavLink>
        <NavLink
          to="/requests"
          className={({ isActive }) =>
            `bottom-nav-link ${isActive ? 'is-active' : ''}`
          }
        >
          <span>{t.nav.requests}</span>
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
        <span>{t.nav.home}</span>
      </NavLink>
      <NavLink
        to="/design"
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>{t.nav.design}</span>
      </NavLink>
      <NavLink
        to="/fix"
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>{t.nav.fix}</span>
      </NavLink>
      <NavLink
        to="/projects"
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>{t.nav.projects}</span>
      </NavLink>
      <NavLink
        to="/requests"
        className={({ isActive }) =>
          `bottom-nav-link ${isActive ? 'is-active' : ''}`
        }
      >
        <span>{t.nav.requests}</span>
      </NavLink>
    </nav>
  );
}

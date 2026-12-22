import { useNavigate } from 'react-router-dom';
import { text } from '../text/en';

const SERVICE_CARDS = [
  { key: 'architect', part: text.home.parts.architect },
  { key: 'mason', part: text.home.parts.mason },
  { key: 'electrician', part: text.home.parts.electrician },
  { key: 'plumber', part: text.home.parts.plumber },
];

export function HomePage() {
  const navigate = useNavigate();

  function openService(serviceKey) {
    navigate(`/search?service=${serviceKey}`);
  }

  function handleSvgKeyDown(event, serviceKey) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openService(serviceKey);
    }
  }

  return (
    <main className="page-shell home-shell">
      <section className="home-intro">
        <h1 className="home-title">{text.home.title}</h1>
        <p className="home-subtitle">{text.home.subtitle}</p>
      </section>

      <section className="blueprint-card" aria-label={text.home.blueprintHint}>
        <svg
          className="blueprint-svg"
          viewBox="0 0 360 250"
          role="img"
          aria-label={text.home.blueprintHint}
        >
          {/* Subtle blueprint grid */}
          <defs>
            <pattern
              id="bp-grid"
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="#1B4B8F"
                strokeOpacity="0.08"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="360" height="250" fill="url(#bp-grid)" rx="12" />

          {/* Ground line */}
          <line
            x1="24"
            y1="210"
            x2="336"
            y2="210"
            stroke="#1B4B8F"
            strokeWidth="2"
            strokeDasharray="6 4"
          />

          {/* Roof outline (non-interactive structure) */}
          <polyline
            points="72,102 180,38 288,102"
            fill="none"
            stroke="#1B4B8F"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* 1. WALLS -> Masons */}
          <g
            className="bp-part"
            role="button"
            tabIndex={0}
            aria-label={`${text.home.parts.mason} - ${text.services.mason}`}
            onClick={() => openService('mason')}
            onKeyDown={(e) => handleSvgKeyDown(e, 'mason')}
          >
            <rect
              x="86"
              y="102"
              width="188"
              height="108"
              fill="#FFFFFF"
              fillOpacity="0.85"
              stroke="#1B4B8F"
              strokeWidth="2.5"
            />
            {/* Brick courses */}
            <line x1="94" y1="132" x2="132" y2="132" stroke="#1B4B8F" strokeWidth="1.5" />
            <line x1="94" y1="144" x2="132" y2="144" stroke="#1B4B8F" strokeWidth="1.5" />
            <line x1="112" y1="132" x2="112" y2="144" stroke="#1B4B8F" strokeWidth="1.5" />
            {/* Label */}
            <line x1="86" y1="140" x2="48" y2="140" stroke="#17212B" strokeWidth="1.5" />
            <circle cx="86" cy="140" r="3" fill="#F5B700" stroke="#17212B" strokeWidth="1.5" />
            <text x="12" y="135" className="bp-label">
              {text.home.parts.mason}
            </text>
          </g>

          {/* 2. DRAWING BOARD -> Architects */}
          <g
            className="bp-part"
            role="button"
            tabIndex={0}
            aria-label={`${text.home.parts.architect} - ${text.services.architect}`}
            onClick={() => openService('architect')}
            onKeyDown={(e) => handleSvgKeyDown(e, 'architect')}
          >
            <rect
              x="146"
              y="128"
              width="68"
              height="44"
              rx="3"
              fill="#EEF0F2"
              stroke="#1B4B8F"
              strokeWidth="2"
            />
            <line x1="156" y1="140" x2="204" y2="140" stroke="#1B4B8F" strokeWidth="1.5" />
            <line x1="156" y1="150" x2="192" y2="150" stroke="#1B4B8F" strokeWidth="1.5" />
            <line x1="156" y1="160" x2="180" y2="160" stroke="#1B4B8F" strokeWidth="1.5" />
            {/* Stand */}
            <line x1="160" y1="172" x2="152" y2="190" stroke="#1B4B8F" strokeWidth="2" />
            <line x1="200" y1="172" x2="208" y2="190" stroke="#1B4B8F" strokeWidth="2" />
            {/* Label */}
            <line x1="180" y1="128" x2="180" y2="90" stroke="#17212B" strokeWidth="1.5" />
            <circle cx="180" cy="128" r="3" fill="#F5B700" stroke="#17212B" strokeWidth="1.5" />
            <text x="180" y="82" textAnchor="middle" className="bp-label">
              {text.home.parts.architect}
            </text>
          </g>

          {/* 3. WIRING -> Electricians */}
          <g
            className="bp-part"
            role="button"
            tabIndex={0}
            aria-label={`${text.home.parts.electrician} - ${text.services.electrician}`}
            onClick={() => openService('electrician')}
            onKeyDown={(e) => handleSvgKeyDown(e, 'electrician')}
          >
            <polyline
              points="232,102 232,126 254,126 244,142 260,142 246,162"
              fill="none"
              stroke="#1B4B8F"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="232" cy="110" r="14" fill="transparent" />
            {/* Label */}
            <line x1="254" y1="126" x2="296" y2="118" stroke="#17212B" strokeWidth="1.5" />
            <circle cx="254" cy="126" r="3" fill="#F5B700" stroke="#17212B" strokeWidth="1.5" />
            <text x="300" y="114" className="bp-label">
              {text.home.parts.electrician}
            </text>
          </g>

          {/* 4. PIPES -> Plumbers */}
          <g
            className="bp-part"
            role="button"
            tabIndex={0}
            aria-label={`${text.home.parts.plumber} - ${text.services.plumber}`}
            onClick={() => openService('plumber')}
            onKeyDown={(e) => handleSvgKeyDown(e, 'plumber')}
          >
            <polyline
              points="274,178 302,178 302,210"
              fill="none"
              stroke="#1B4B8F"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="294" y1="194" x2="310" y2="194" stroke="#17212B" strokeWidth="2" />
            {/* Label */}
            <circle cx="302" cy="178" r="3" fill="#F5B700" stroke="#17212B" strokeWidth="1.5" />
            <text x="310" y="172" className="bp-label">
              {text.home.parts.plumber}
            </text>
          </g>
        </svg>
      </section>

      <section className="home-services" aria-label={text.search.serviceLabel}>
        <div className="service-grid">
          {SERVICE_CARDS.map((item) => (
            <button
              key={item.key}
              type="button"
              className="service-tile"
              onClick={() => openService(item.key)}
            >
              <span className="service-tile-title">
                {text.services[item.key]}
              </span>
              <span className="service-tile-part">{item.part}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block home-browse-btn"
          onClick={() => navigate('/search')}
        >
          {text.home.browseAll}
        </button>
      </section>
    </main>
  );
}

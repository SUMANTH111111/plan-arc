import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { calculatePlotPlan } from '../lib/plotCalculator';
import { supabase } from '../lib/supabase';
import { text } from '../text/en';

const SERVICE_CARDS = [
  { key: 'architect', part: text.home.parts.architect },
  { key: 'mason', part: text.home.parts.mason },
  { key: 'electrician', part: text.home.parts.electrician },
  { key: 'plumber', part: text.home.parts.plumber },
];

export function HomePage() {
  const navigate = useNavigate();
  const [plotWidth, setPlotWidth] = useState(30);
  const [plotLength, setPlotLength] = useState(40);
  const [plotFloors, setPlotFloors] = useState(1);
  const [plotBedrooms, setPlotBedrooms] = useState(2);
  const [aiLanguage, setAiLanguage] = useState('en');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiExplanation, setAiExplanation] = useState('');
  const [recommendedProviders, setRecommendedProviders] = useState([]);

  const computedPlan = useMemo(
    () =>
      calculatePlotPlan({
        widthFt: plotWidth,
        lengthFt: plotLength,
        floors: plotFloors,
        bedrooms: plotBedrooms,
      }),
    [plotWidth, plotLength, plotFloors, plotBedrooms]
  );

  async function handleExplainPlan() {
    setAiError('');
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('explain-plan', {
        body: { plan: computedPlan, language: aiLanguage },
      });

      if (error) {
        let message = error.message || 'Could not get AI explanation.';
        if (error.context && typeof error.context.json === 'function') {
          try {
            const errBody = await error.context.json();
            if (errBody?.error) message = errBody.error;
          } catch {
            // ignore JSON parse errors
          }
        }
        setAiError(message);
        return;
      }
      if (data?.error) {
        setAiError(data.error);
        return;
      }
      setAiExplanation(data?.explanation || '');
      // Fetch top-rated approved architects to recommend.
      const { data: provs } = await supabase
        .from('providers')
        .select('id, town, available')
        .eq('approved', true)
        .eq('service', 'architect')
        .limit(10);

      if (provs && provs.length > 0) {
        const ids = provs.map((p) => p.id);
        const [{ data: profs }, { data: rats }] = await Promise.all([
          supabase.from('profiles').select('id, full_name').in('id', ids),
          supabase.from('ratings').select('provider_id, stars').in('provider_id', ids),
        ]);
        const nameMap = new Map((profs || []).map((p) => [p.id, p.full_name]));
        const ratMap = new Map();
        for (const r of rats || []) {
          const prev = ratMap.get(r.provider_id) || { sum: 0, count: 0 };
          prev.sum += Number(r.stars) || 0;
          prev.count += 1;
          ratMap.set(r.provider_id, prev);
        }
        const ranked = provs
          .map((p) => {
            const st = ratMap.get(p.id);
            const avg = st ? st.sum / st.count : 0;
            return {
              id: p.id,
              name: nameMap.get(p.id) || 'Architect',
              town: p.town,
              available: p.available,
              avgRating: st ? avg.toFixed(1) : null,
              ratingCount: st ? st.count : 0,
              score: avg * 10 + (p.available ? 1 : 0),
            };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 3);
        setRecommendedProviders(ranked);
      }
    } catch (err) {
      setAiError(err?.message || 'Could not get AI explanation.');
    } finally {
      setAiLoading(false);
    }
  }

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

      <section className="card section-gap" aria-labelledby="plan-plot-heading">
        <h2 id="plan-plot-heading" className="section-title">
          Plan My Plot
        </h2>
        <p className="field-hint">
          Calculate plot area and room sizes (works without AI).
        </p>

        <div className="plot-grid">
          <div className="field">
            <label htmlFor="plot-width">Width (ft)</label>
            <input
              id="plot-width"
              type="number"
              min="15"
              max="200"
              value={plotWidth}
              onChange={(e) => setPlotWidth(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="plot-length">Length (ft)</label>
            <input
              id="plot-length"
              type="number"
              min="15"
              max="200"
              value={plotLength}
              onChange={(e) => setPlotLength(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="plot-floors">Floors</label>
            <select
              id="plot-floors"
              value={plotFloors}
              onChange={(e) => setPlotFloors(Number(e.target.value))}
            >
              <option value={1}>1 Floor</option>
              <option value={2}>2 Floors</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="plot-bedrooms">Bedrooms</label>
            <select
              id="plot-bedrooms"
              value={plotBedrooms}
              onChange={(e) => setPlotBedrooms(Number(e.target.value))}
            >
              <option value={1}>1 BHK</option>
              <option value={2}>2 BHK</option>
              <option value={3}>3 BHK</option>
              <option value={4}>4 BHK</option>
            </select>
          </div>
        </div>

        <div className="plot-summary">
          <div>
            <strong>Plot:</strong> {computedPlan.plotAreaSqFt} sq ft
          </div>
          <div>
            <strong>Built-up:</strong> {computedPlan.totalBuiltUpSqFt} sq ft
          </div>
          <div>
            <strong>Open/Setback:</strong> {computedPlan.openAreaSqFt} sq ft
          </div>
        </div>

        <ul className="plot-rooms-list">
          {computedPlan.rooms.map((room) => (
            <li key={room.name}>
              <span>{room.name}</span>
              <span>
                {room.areaSqFt} sq ft{room.note ? ` (${room.note})` : ''}
              </span>
            </li>
          ))}
        </ul>

        <div className="ai-explain-box">
          <div className="field">
            <label htmlFor="ai-language">Explain in</label>
            <select
              id="ai-language"
              value={aiLanguage}
              onChange={(e) => setAiLanguage(e.target.value)}
              disabled={aiLoading}
            >
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={handleExplainPlan}
            disabled={aiLoading}
          >
            {aiLoading ? 'Explaining...' : 'Explain My Plan (AI)'}
          </button>

          {aiError && (
            <div className="alert alert-error section-gap" role="alert">
              <p>{aiError}</p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleExplainPlan}
                disabled={aiLoading}
              >
                Retry
              </button>
            </div>
          )}

          {aiExplanation && (
            <div className="ai-result-box" role="status">
              <span className="ai-badge">AI suggestion, please verify</span>
              <p className="ai-result-text">{aiExplanation}</p>
              {recommendedProviders.length > 0 && (
                <div className="section-gap">
                  <strong>Top Architects for this plan:</strong>
                  <ul className="plot-rooms-list">
                    {recommendedProviders.map((prov) => (
                      <li key={prov.id}>
                        <span>
                          {prov.name} ({prov.town})
                          {prov.available ? ' · Available today' : ''}
                        </span>
                        <span>
                          {prov.avgRating
                            ? `★ ${prov.avgRating} (${prov.ratingCount})`
                            : 'No ratings yet'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={() => navigate('/search?service=architect')}
                  >
                    View Architects
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

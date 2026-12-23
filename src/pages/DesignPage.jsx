import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { INTERIOR_IDEAS, SAMPLE_PLANS } from '../data/plans';
import { calculatePlotPlan, generateBuildOptions } from '../lib/plotCalculator';
import { supabase } from '../lib/supabase';
import { text } from '../text/en';

export function DesignPage() {
  const navigate = useNavigate();
  const [plotWidth, setPlotWidth] = useState(30);
  const [plotLength, setPlotLength] = useState(40);
  const [plotFloors, setPlotFloors] = useState(1);
  const [plotBedrooms, setPlotBedrooms] = useState(2);
  const [plotBudgetLakhs, setPlotBudgetLakhs] = useState(25);
  const [plotParking, setPlotParking] = useState('bike');
  const [plotVastu, setPlotVastu] = useState('east');
  const [aiLanguage, setAiLanguage] = useState('en');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiExplanation, setAiExplanation] = useState('');
  const [recommendedProviders, setRecommendedProviders] = useState([]);

  // House example filters
  const [plotFilter, setPlotFilter] = useState('all');
  const [floorsFilter, setFloorsFilter] = useState('all');
  const [styleFilter, setStyleFilter] = useState('all');

  const filteredPlans = useMemo(
    () =>
      SAMPLE_PLANS.filter((plan) => {
        if (plotFilter !== 'all' && plan.plotCategory !== plotFilter) return false;
        if (floorsFilter !== 'all' && plan.floorsCategory !== floorsFilter) return false;
        if (styleFilter !== 'all' && plan.style !== styleFilter) return false;
        return true;
      }),
    [plotFilter, floorsFilter, styleFilter]
  );

  const computedPlan = useMemo(
    () =>
      calculatePlotPlan({
        widthFt: plotWidth,
        lengthFt: plotLength,
        floors: plotFloors,
        bedrooms: plotBedrooms,
        budgetLakhs: plotBudgetLakhs,
        parking: plotParking,
        vastu: plotVastu,
      }),
    [plotWidth, plotLength, plotFloors, plotBedrooms, plotBudgetLakhs, plotParking, plotVastu]
  );

  const buildOptions = useMemo(() => generateBuildOptions(computedPlan), [computedPlan]);

  async function handleExplainPlan() {
    setAiError('');
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('explain-plan', {
        body: { plan: computedPlan, language: aiLanguage },
      });

      if (error) {
        let message = error.message || text.design.explainError;
        if (error.context && typeof error.context.json === 'function') {
          try {
            const errBody = await error.context.json();
            if (errBody?.error) message = errBody.error;
          } catch {
            // ignore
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
              name: nameMap.get(p.id) || text.services.architect,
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
      setAiError(err?.message || text.design.explainError);
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <main className="page-shell home-shell">
      <section className="home-intro">
        <h1 className="home-title">{text.design.title}</h1>
        <p className="home-subtitle">{text.design.subtitle}</p>
      </section>

      <section className="card" aria-labelledby="plan-plot-heading">
        <h2 id="plan-plot-heading" className="section-title">
          {text.design.plotTitle}
        </h2>
        <p className="field-hint">{text.design.plotHint}</p>

        <div className="plot-grid">
          <div className="field">
            <label htmlFor="plot-width">{text.design.widthLabel}</label>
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
            <label htmlFor="plot-length">{text.design.lengthLabel}</label>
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
            <label htmlFor="plot-floors">{text.design.floorsLabel}</label>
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
            <label htmlFor="plot-bedrooms">{text.design.bedroomsLabel}</label>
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
          <div className="field">
            <label htmlFor="plot-budget">Budget (₹ lakhs)</label>
            <input
              id="plot-budget"
              type="number"
              min="5"
              max="500"
              value={plotBudgetLakhs}
              onChange={(e) => setPlotBudgetLakhs(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="plot-parking">Parking</label>
            <select
              id="plot-parking"
              value={plotParking}
              onChange={(e) => setPlotParking(e.target.value)}
            >
              <option value="none">No parking</option>
              <option value="bike">Two-wheeler</option>
              <option value="car">1 Car</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="plot-vastu">Vastu preference</label>
            <select
              id="plot-vastu"
              value={plotVastu}
              onChange={(e) => setPlotVastu(e.target.value)}
            >
              <option value="none">Flexible</option>
              <option value="east">East facing</option>
              <option value="north">North facing</option>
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

        <div className="build-options-block">
          <h3 className="sub-heading">Best way to build (calculated in code)</h3>
          <p className="field-hint">
            Approximate planning figures based on ₹1,650–₹2,050/sq ft. Verify locally with an architect.
          </p>
          <div className="build-options-grid">
            {buildOptions.map((opt) => (
              <div key={opt.id} className="build-option-card">
                <div className="build-option-top">
                  <strong>{opt.title}</strong>
                  <span className={`budget-pill ${opt.fitsBudget ? 'is-ok' : 'is-over'}`}>
                    {opt.fitsBudget ? 'Within budget' : 'Over budget'}
                  </span>
                </div>
                <span className="field-hint">
                  {opt.floorsLabel} · {opt.builtSqFt} sq ft · ~₹{opt.approxLakhs}L
                </span>
                <p className="build-option-text">{opt.highlight}</p>
                <span className="field-hint">{opt.vastuNote}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="ai-explain-box">
          <div className="field">
            <label htmlFor="ai-language">{text.design.explainLangLabel}</label>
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
            {aiLoading ? text.design.explainingButton : text.design.explainButton}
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
                {text.common.retry}
              </button>
            </div>
          )}

          {aiExplanation && (
            <div className="ai-result-box" role="status">
              <span className="ai-badge">{text.design.aiBadge}</span>
              <p className="ai-result-text">{aiExplanation}</p>
              {recommendedProviders.length > 0 && (
                <div className="section-gap">
                  <strong>{text.design.topArchitects}</strong>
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
                            : text.search.noRatings}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="card section-gap" aria-labelledby="concept-plans-heading">
        <div className="page-header-row">
          <h2 id="concept-plans-heading" className="section-title">
            {text.design.conceptPlansTitle}
          </h2>
          <span className="reference-pill">Reference idea</span>
        </div>
        <p className="field-hint">
          Browse {SAMPLE_PLANS.length} free-licensed reference homes. Not buildable drawings.
        </p>

        <div className="plan-filters-grid">
          <div className="field">
            <label htmlFor="filter-plot">Plot size</label>
            <select
              id="filter-plot"
              value={plotFilter}
              onChange={(e) => setPlotFilter(e.target.value)}
            >
              <option value="all">All sizes</option>
              <option value="small">Small (up to 1,000 sq ft)</option>
              <option value="medium">Medium (1,200–1,500 sq ft)</option>
              <option value="large">Large (1,600+ sq ft)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-floors">Floors</label>
            <select
              id="filter-floors"
              value={floorsFilter}
              onChange={(e) => setFloorsFilter(e.target.value)}
            >
              <option value="all">All floors</option>
              <option value="1">1 Floor (G)</option>
              <option value="2">2 Floors (G+1)</option>
              <option value="3+">3+ Floors (G+2)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-style">Style</label>
            <select
              id="filter-style"
              value={styleFilter}
              onChange={(e) => setStyleFilter(e.target.value)}
            >
              <option value="all">All styles</option>
              <option value="Modern">Modern</option>
              <option value="Minimalist">Minimalist</option>
              <option value="Traditional">Traditional</option>
              <option value="Courtyard">Courtyard</option>
            </select>
          </div>
        </div>

        {filteredPlans.length === 0 ? (
          <p className="field-hint">No matching homes. Try clearing a filter.</p>
        ) : (
          <div className="ref-plans-grid">
            {filteredPlans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                className="ref-plan-card"
                onClick={() => navigate(`/plans/${plan.id}`)}
              >
                <img
                  src={plan.image}
                  alt={plan.title}
                  className="ref-plan-img"
                  loading="lazy"
                />
                <div className="ref-plan-body">
                  <div className="ref-plan-tags">
                    <span className="reference-pill">Reference idea</span>
                    <span className="field-hint">{plan.style}</span>
                  </div>
                  <span className="concept-plan-title">{plan.title}</span>
                  <span className="field-hint">
                    {plan.plotSize} · {plan.floors} · {plan.bedrooms}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="card section-gap" aria-labelledby="interior-ideas-heading">
        <div className="page-header-row">
          <h2 id="interior-ideas-heading" className="section-title">
            Interior ideas
          </h2>
          <span className="reference-pill">Reference idea</span>
        </div>
        <div className="ref-plans-grid">
          {INTERIOR_IDEAS.map((idea) => (
            <div key={idea.id} className="ref-plan-card is-static">
              <img
                src={idea.image}
                alt={idea.title}
                className="ref-plan-img"
                loading="lazy"
              />
              <div className="ref-plan-body">
                <div className="ref-plan-tags">
                  <span className="reference-pill">Reference idea</span>
                  <span className="field-hint">{idea.room}</span>
                </div>
                <span className="concept-plan-title">{idea.title}</span>
                <span className="field-hint">{idea.note}</span>
                <span className="field-hint">Source: {idea.source}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card section-gap">
        <h2 className="section-title">{text.design.findTitle}</h2>
        <div className="manual-service-grid">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => navigate('/search?service=architect')}
          >
            {text.design.findArchitect}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => navigate('/search?service=mason')}
          >
            {text.design.findMason}
          </button>
        </div>
      </section>
    </main>
  );
}

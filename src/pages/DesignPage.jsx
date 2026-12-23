import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SAMPLE_PLANS } from '../data/plans';
import { calculatePlotPlan } from '../lib/plotCalculator';
import { supabase } from '../lib/supabase';
import { text } from '../text/en';

export function DesignPage() {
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
        <h2 id="concept-plans-heading" className="section-title">
          {text.design.conceptPlansTitle}
        </h2>
        <div className="concept-plans-list">
          {SAMPLE_PLANS.map((plan) => (
            <button
              key={plan.id}
              type="button"
              className="concept-plan-item"
              onClick={() => navigate(`/plans/${plan.id}`)}
            >
              <span className="concept-plan-title">{plan.title}</span>
              <span className="field-hint">
                {plan.plotSize} · {plan.bedrooms} · {plan.facing}
              </span>
            </button>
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

import { lazy, Suspense, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FloorPlan2D } from '../components/FloorPlan2D';
import { useLanguage } from '../context/LanguageContext';
import { SAMPLE_PLANS, INTERIOR_IDEAS } from '../data/plans';
import { buildHouseModel, DEFAULT_HOUSE_STYLE } from '../lib/houseModel';
import { compressImageUnder1MB } from '../lib/photos';
import { calculatePlotPlan, generateBuildOptions } from '../lib/plotCalculator';
import { supabase } from '../lib/supabase';

const House3DView = lazy(() => import('../components/House3DView'));

export function DesignPage() {
  const navigate = useNavigate();
  const { t: text } = useLanguage();
  const [plotWidth, setPlotWidth] = useState(30);
  const [plotLength, setPlotLength] = useState(40);
  const [plotFloors, setPlotFloors] = useState(1);
  const [plotBedrooms, setPlotBedrooms] = useState(2);
  const [plotBudgetLakhs, setPlotBudgetLakhs] = useState(25);
  const [plotParking, setPlotParking] = useState('bike');
  const [plotVastu, setPlotVastu] = useState('east');
  const [plotRoadSide, setPlotRoadSide] = useState('south');
  const [plotNorthDeg, setPlotNorthDeg] = useState(0);
  const [houseStyle, setHouseStyle] = useState(DEFAULT_HOUSE_STYLE);
  const [prevStyle, setPrevStyle] = useState(null);
  const [stylePref, setStylePref] = useState('');
  const [styleLoading, setStyleLoading] = useState(false);
  const [styleError, setStyleError] = useState('');
  const [styleOptionsAI, setStyleOptionsAI] = useState([]);
  const [show3D, setShow3D] = useState(false);
  const [captured3DUrl, setCaptured3DUrl] = useState('');
  const [previewConsent, setPreviewConsent] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [previewImage, setPreviewImage] = useState('');
  const [aiLanguage, setAiLanguage] = useState('en');

  // Get buildable drawings state
  const [architectsList, setArchitectsList] = useState([]);
  const [selectedArchId, setSelectedArchId] = useState('');
  const [drawingsSending, setDrawingsSending] = useState(false);
  const [drawingsMsg, setDrawingsMsg] = useState('');
  const [drawingsError, setDrawingsError] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiExplanation, setAiExplanation] = useState('');
  const [recommendedProviders, setRecommendedProviders] = useState([]);

  // House example filters
  const [plotFilter, setPlotFilter] = useState('all');
  const [floorsFilter, setFloorsFilter] = useState('all');
  const [styleFilter, setStyleFilter] = useState('all');

  // Concept pictures (Cloudflare Workers AI)
  const [conceptStyle, setConceptStyle] = useState('Modern');
  const [conceptLoading, setConceptLoading] = useState(false);
  const [conceptError, setConceptError] = useState('');
  const [conceptImages, setConceptImages] = useState([]);

  // Site Check (Gemini, up to 3 land photos, never stored)
  const [siteFiles, setSiteFiles] = useState([]);
  const [siteNote, setSiteNote] = useState('');
  const [siteConsent, setSiteConsent] = useState(false);
  const [siteLoading, setSiteLoading] = useState(false);
  const [siteError, setSiteError] = useState('');
  const [siteReport, setSiteReport] = useState('');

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

  const houseModel = useMemo(
    () =>
      buildHouseModel({
        widthFt: plotWidth,
        lengthFt: plotLength,
        floors: plotFloors,
        bedrooms: plotBedrooms,
        parking: plotParking,
        roadSide: plotRoadSide,
        northDeg: plotNorthDeg,
        style: houseStyle,
      }),
    [plotWidth, plotLength, plotFloors, plotBedrooms, plotParking, plotRoadSide, plotNorthDeg, houseStyle]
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

  async function extractFunctionError(error, fallback) {
    let message = error?.message || fallback;
    if (error?.context && typeof error.context.json === 'function') {
      try {
        const body = await error.context.json();
        if (body?.error) message = body.error;
      } catch {
        // ignore JSON parse errors
      }
    }
    return message;
  }

  async function handleGenerateConcepts() {
    setConceptError('');
    setConceptLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('concept-images', {
        body: {
          floors: computedPlan.floors,
          bedrooms: computedPlan.bedrooms,
          style: conceptStyle,
          parking: computedPlan.parking,
        },
      });
      if (error) {
        setConceptError(await extractFunctionError(error, 'Could not generate concept images.'));
        return;
      }
      if (data?.error) {
        setConceptError(data.error);
        return;
      }
      setConceptImages(Array.isArray(data?.images) ? data.images : []);
    } catch (err) {
      setConceptError(err?.message || 'Could not generate concept images.');
    } finally {
      setConceptLoading(false);
    }
  }

  async function handleSiteCheck(event) {
    event.preventDefault();
    setSiteError('');
    setSiteReport('');

    if (siteFiles.length === 0) {
      setSiteError('Please select 1 to 3 land photos.');
      return;
    }
    if (!siteConsent) {
      setSiteError('Please confirm consent before sending photos to Google.');
      return;
    }

    setSiteLoading(true);
    try {
      const encoded = [];
      for (const file of siteFiles.slice(0, 3)) {
        const { blob, mimeType } = await compressImageUnder1MB(file);
        const imageBase64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
          reader.onerror = () => reject(new Error('Could not read photo.'));
          reader.readAsDataURL(blob);
        });
        encoded.push({ imageBase64, mimeType });
      }

      const { data, error } = await supabase.functions.invoke('site-check', {
        body: { images: encoded, note: siteNote.trim() },
      });
      if (error) {
        setSiteError(await extractFunctionError(error, 'Could not run site check.'));
        return;
      }
      if (data?.error) {
        setSiteError(data.error);
        return;
      }
      setSiteReport(data?.report || '');
    } catch (err) {
      setSiteError(err?.message || 'Could not run site check.');
    } finally {
      setSiteLoading(false);
    }
  }

  async function handleSuggestStyles() {
    setStyleError('');
    setStyleLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('style-house', {
        body: { preference: stylePref.trim() },
      });
      if (error) {
        setStyleError(await extractFunctionError(error, 'Could not suggest styles.'));
        return;
      }
      if (data?.error) {
        setStyleError(data.error);
        return;
      }
      setStyleOptionsAI(Array.isArray(data?.options) ? data.options : []);
    } catch (err) {
      setStyleError(err?.message || 'Could not suggest styles.');
    } finally {
      setStyleLoading(false);
    }
  }

  function applyStyleOption(opt) {
    setPrevStyle(houseStyle);
    setHouseStyle({
      wallColor: opt.wallColor,
      roofType: opt.roofType,
      roofColor: opt.roofColor,
      windowStyle: opt.windowStyle,
      material: opt.material,
    });
  }

  function handleUndoStyle() {
    if (!prevStyle) return;
    setHouseStyle(prevStyle);
    setPrevStyle(null);
  }

  async function handleLoadArchitects() {
    setDrawingsError('');
    const { data: provs } = await supabase
      .from('providers')
      .select('id, town')
      .eq('approved', true)
      .eq('service', 'architect');
    if (!provs || provs.length === 0) {
      setArchitectsList([]);
      setDrawingsError('No approved architects found yet.');
      return;
    }
    const ids = provs.map((p) => p.id);
    const { data: profs } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', ids);
    const nameMap = new Map((profs || []).map((p) => [p.id, p.full_name]));
    const list = provs.map((p) => ({
      id: p.id,
      label: `${nameMap.get(p.id) || 'Architect'} (${p.town})`,
    }));
    setArchitectsList(list);
    if (list[0]) setSelectedArchId(list[0].id);
  }

  async function handleSendPlanToArchitect() {
    setDrawingsError('');
    setDrawingsMsg('');
    if (!selectedArchId) {
      setDrawingsError('Please load and select an approved architect first.');
      return;
    }
    setDrawingsSending(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      if (!userId) {
        setDrawingsError('Please log in first.');
        return;
      }
      const details = `Buildable drawings request: ${houseModel.plot.widthFt}×${houseModel.plot.lengthFt} ft, ${houseModel.floors.length} floor(s), ${houseModel.footprint.areaSqFt} sq ft footprint, road ${houseModel.plot.roadSide}.`;
      const { data: reqRow, error: reqErr } = await supabase
        .from('requests')
        .insert({
          user_id: userId,
          provider_id: selectedArchId,
          details,
        })
        .select('id')
        .single();
      if (reqErr) {
        setDrawingsError(reqErr.message || 'Could not create request.');
        return;
      }
      const { error: drwErr } = await supabase.from('plan_drawings').insert({
        request_id: reqRow.id,
        user_id: userId,
        provider_id: selectedArchId,
        house_model_json: houseModel,
      });
      if (drwErr) {
        setDrawingsError(drwErr.message || 'Request sent, but could not attach plan JSON (run v4_drawings.sql).');
        return;
      }
      setDrawingsMsg('Draft plan sent! Check Requests to receive the architect’s private PDF.');
    } finally {
      setDrawingsSending(false);
    }
  }

  async function handleRenderPreview() {
    setPreviewError('');
    setPreviewImage('');
    if (!captured3DUrl) {
      setPreviewError('First tap "Use for AI Preview" inside the 3D view.');
      return;
    }
    if (!previewConsent) {
      setPreviewError('Please confirm consent before sending the screenshot to Cloudflare AI.');
      return;
    }
    setPreviewLoading(true);
    try {
      const imageBase64 = captured3DUrl.split(',')[1] || '';
      const { data, error } = await supabase.functions.invoke('render-preview', {
        body: { imageBase64, style: houseStyle },
      });
      if (error) {
        setPreviewError(await extractFunctionError(error, 'Could not generate AI mood picture.'));
        return;
      }
      if (data?.error) {
        setPreviewError(data.error);
        return;
      }
      setPreviewImage(data?.image || '');
    } catch (err) {
      setPreviewError(err?.message || 'Could not generate AI mood picture.');
    } finally {
      setPreviewLoading(false);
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
          <div className="field">
            <label htmlFor="plot-road">Road side</label>
            <select
              id="plot-road"
              value={plotRoadSide}
              onChange={(e) => setPlotRoadSide(e.target.value)}
            >
              <option value="south">South (bottom)</option>
              <option value="north">North (top)</option>
              <option value="east">East (right)</option>
              <option value="west">West (left)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="plot-north">North arrow (°)</label>
            <input
              id="plot-north"
              type="number"
              min="0"
              max="359"
              value={plotNorthDeg}
              onChange={(e) => setPlotNorthDeg(Number(e.target.value) || 0)}
            />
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
          <h3 className="sub-heading">2D Draft Floor Plan (to scale)</h3>
          <FloorPlan2D model={houseModel} />
        </div>

        <div className="build-options-block">
          <div className="page-header-row">
            <h3 className="sub-heading">3D View (Interactive)</h3>
            <button
              type="button"
              className="btn btn-secondary fp-pdf-btn"
              onClick={() => setShow3D((prev) => !prev)}
            >
              {show3D ? 'Hide 3D View' : 'Open 3D View'}
            </button>
          </div>
          {show3D && (
            <Suspense fallback={<p className="field-hint">Loading 3D view...</p>}>
              <House3DView model={houseModel} onCapture={setCaptured3DUrl} />
            </Suspense>
          )}
          {captured3DUrl && (
            <div className="build-options-block">
              <h4 className="sub-heading">Realistic Preview (AI mood picture)</h4>
              <img src={captured3DUrl} alt="Captured 3D screenshot" className="ref-plan-img" />
              <label className="toggle-row section-gap">
                <input
                  type="checkbox"
                  checked={previewConsent}
                  onChange={(e) => setPreviewConsent(e.target.checked)}
                  disabled={previewLoading}
                />
                <span className="toggle-copy">
                  <span className="toggle-hint">
                    I agree to send this 3D screenshot to Cloudflare Workers AI. Not stored by PLAN ARC.
                  </span>
                </span>
              </label>
              {previewError && (
                <div className="alert alert-error section-gap" role="alert">
                  {previewError}
                </div>
              )}
              <button
                type="button"
                className="btn btn-primary btn-block section-gap"
                onClick={handleRenderPreview}
                disabled={previewLoading}
              >
                {previewLoading ? 'Rendering AI mood picture...' : 'Generate AI Mood Picture'}
              </button>
              {previewImage && (
                <div className="ref-plan-card is-static section-gap">
                  <img src={previewImage} alt="AI mood picture" className="ref-plan-img" />
                  <div className="ref-plan-body">
                    <span className="reference-pill">AI mood picture</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="build-options-block">
          <h3 className="sub-heading">Style with AI (Groq · fixed list, sizes never change)</h3>
          <div className="field">
            <label htmlFor="style-pref">Mood or preference (optional)</label>
            <input
              id="style-pref"
              type="text"
              maxLength={200}
              value={stylePref}
              onChange={(e) => setStylePref(e.target.value)}
              placeholder="e.g. Cool and minimal, easy to clean"
              disabled={styleLoading}
            />
          </div>
          <div className="house3d-actions section-gap">
            <button
              type="button"
              className="btn btn-secondary fp-pdf-btn"
              onClick={handleSuggestStyles}
              disabled={styleLoading}
            >
              {styleLoading ? 'Suggesting...' : 'Suggest 3 Styles'}
            </button>
            {prevStyle && (
              <button
                type="button"
                className="btn btn-secondary fp-pdf-btn"
                onClick={handleUndoStyle}
              >
                Undo Style
              </button>
            )}
          </div>
          {styleError && (
            <div className="alert alert-error section-gap" role="alert">
              {styleError}
            </div>
          )}
          {styleOptionsAI.length > 0 && (
            <div className="build-options-grid section-gap">
              {styleOptionsAI.map((opt) => (
                <button
                  key={opt.name}
                  type="button"
                  className="concept-plan-item"
                  onClick={() => applyStyleOption(opt)}
                >
                  <span className="concept-plan-title">{opt.name}</span>
                  <span className="field-hint">
                    Wall: {opt.wallColor} · Roof: {opt.roofType} ({opt.roofColor}) · {opt.material}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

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

      <section className="card section-gap" aria-labelledby="concept-ai-heading">
        <div className="page-header-row">
          <h2 id="concept-ai-heading" className="section-title">
            Generate 3 House Concept Pictures
          </h2>
          <span className="reference-pill">Concept only, not a buildable design</span>
        </div>
        <p className="field-hint">
          Uses Cloudflare Workers AI (counts toward your 5/day AI limit).
        </p>
        <div className="field">
          <label htmlFor="concept-style">House style</label>
          <select
            id="concept-style"
            value={conceptStyle}
            onChange={(e) => setConceptStyle(e.target.value)}
            disabled={conceptLoading}
          >
            <option value="Modern">Modern</option>
            <option value="Minimalist">Minimalist</option>
            <option value="Traditional">Traditional</option>
            <option value="Courtyard">Courtyard</option>
          </select>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-block section-gap"
          onClick={handleGenerateConcepts}
          disabled={conceptLoading}
        >
          {conceptLoading ? 'Generating 3 concepts...' : 'Generate 3 Concept Pictures'}
        </button>
        {conceptError && (
          <div className="alert alert-error section-gap" role="alert">
            {conceptError}
          </div>
        )}
        {conceptImages.length > 0 && (
          <div className="ref-plans-grid section-gap">
            {conceptImages.map((src, idx) => (
              <div key={`concept-${idx}`} className="ref-plan-card is-static">
                <img
                  src={src}
                  alt={`House concept ${idx + 1}`}
                  className="ref-plan-img"
                />
                <div className="ref-plan-body">
                  <span className="reference-pill">Concept only, not a buildable design</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card section-gap" aria-labelledby="site-check-heading">
        <h2 id="site-check-heading" className="section-title">
          Site Check (Land Photos)
        </h2>
        <p className="field-hint">
          Upload up to 3 photos of your plot to get visible observations and what to verify with an engineer. Never calls land safe or good.
        </p>
        <form className="form-stack" onSubmit={handleSiteCheck}>
          <div className="field">
            <label htmlFor="site-photos">Land photos (max 3, JPEG/PNG/WebP)</label>
            <input
              id="site-photos"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => setSiteFiles(Array.from(e.target.files || []).slice(0, 3))}
              disabled={siteLoading}
            />
            {siteFiles.length > 0 && (
              <span className="field-hint">{siteFiles.length} photo(s) selected</span>
            )}
          </div>
          <div className="field">
            <label htmlFor="site-note">Short note (optional)</label>
            <input
              id="site-note"
              type="text"
              maxLength={300}
              value={siteNote}
              onChange={(e) => setSiteNote(e.target.value)}
              placeholder="e.g. Slight slope near back boundary"
              disabled={siteLoading}
            />
          </div>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={siteConsent}
              onChange={(e) => setSiteConsent(e.target.checked)}
              disabled={siteLoading}
            />
            <span className="toggle-copy">
              <span className="toggle-hint">
                I agree that these photos go to Google (Gemini) and may be used to improve its products. Photos are not stored by PLAN ARC.
              </span>
            </span>
          </label>
          {siteError && (
            <div className="alert alert-error" role="alert">
              {siteError}
            </div>
          )}
          <button
            type="submit"
            className="btn btn-secondary btn-block"
            disabled={siteLoading}
          >
            {siteLoading ? 'Checking photos...' : 'Run Site Check (AI)'}
          </button>
        </form>
        {siteReport && (
          <div className="ai-result-box section-gap" role="status">
            <span className="ai-badge">AI suggestion, please verify</span>
            <p className="ai-result-text">{siteReport}</p>
          </div>
        )}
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
        <h2 className="section-title">Get buildable drawings</h2>
        <p className="field-hint">
          Send this draft plan to an approved architect to receive private, buildable PDF drawings. Only you, that architect, and admin can open the file.
        </p>
        <div className="form-stack section-gap">
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={handleLoadArchitects}
          >
            Load Approved Architects
          </button>
          {architectsList.length > 0 && (
            <div className="field">
              <label htmlFor="draw-arch-select">Choose architect</label>
              <select
                id="draw-arch-select"
                value={selectedArchId}
                onChange={(e) => setSelectedArchId(e.target.value)}
                disabled={drawingsSending}
              >
                {architectsList.map((a) => (
                  <option key={a.id} value={a.id}>{a.label}</option>
                ))}
              </select>
            </div>
          )}
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={handleSendPlanToArchitect}
            disabled={drawingsSending || !selectedArchId}
          >
            {drawingsSending ? 'Sending draft plan...' : 'Send Draft Plan to Architect'}
          </button>
          {drawingsError && (
            <div className="alert alert-error" role="alert">{drawingsError}</div>
          )}
          {drawingsMsg && (
            <div className="alert alert-success" role="status">{drawingsMsg}</div>
          )}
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

import { lazy, Suspense, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FloorPlan2D } from '../components/FloorPlan2D';
import { useLanguage } from '../context/LanguageContext';
import { SAMPLE_PLANS, INTERIOR_IDEAS } from '../data/plans';
import {
  buildHouseModel,
  DEFAULT_HOUSE_STYLE,
  LAYOUT_VARIANTS,
  summarizeHouseModel,
} from '../lib/houseModel';
import { compressImageUnder1MB } from '../lib/photos';
import { supabase } from '../lib/supabase';

const House3DView = lazy(() => import('../components/House3DView'));

const DESIGN_TABS = [
  { id: 'overview', label: 'Overview & Table' },
  { id: 'plan2d', label: '2D Draft Plan' },
  { id: 'view3d', label: '3D & Style' },
  { id: 'ai', label: 'AI Tools' },
  { id: 'ideas', label: 'House Ideas' },
];

export function DesignPage() {
  const navigate = useNavigate();
  const { t: text } = useLanguage();

  const [activeTab, setActiveTab] = useState('overview');
  const [plotWidth, setPlotWidth] = useState(30);
  const [plotLength, setPlotLength] = useState(40);
  const [plotFloors, setPlotFloors] = useState(1);
  const [plotBedrooms, setPlotBedrooms] = useState(2);
  const [plotBudgetLakhs, setPlotBudgetLakhs] = useState(25);
  const [plotParking, setPlotParking] = useState('bike');
  const [plotVastu, setPlotVastu] = useState('east');
  const [plotRoadSide, setPlotRoadSide] = useState('south');
  const [plotNorthDeg, setPlotNorthDeg] = useState(0);
  const [layoutVariant, setLayoutVariant] = useState('standard');

  const [houseStyle, setHouseStyle] = useState(DEFAULT_HOUSE_STYLE);
  const [prevStyle, setPrevStyle] = useState(null);
  const [stylePref, setStylePref] = useState('');
  const [styleLoading, setStyleLoading] = useState(false);
  const [styleError, setStyleError] = useState('');
  const [styleOptionsAI, setStyleOptionsAI] = useState([]);

  const [captured3DUrl, setCaptured3DUrl] = useState('');
  const [previewConsent, setPreviewConsent] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [previewImage, setPreviewImage] = useState('');

  // Explain My Plan AI
  const [aiLanguage, setAiLanguage] = useState('en');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiExplanation, setAiExplanation] = useState('');
  const [recommendedProviders, setRecommendedProviders] = useState([]);

  // Concept pictures (Cloudflare)
  const [conceptStyle, setConceptStyle] = useState('Modern');
  const [conceptLoading, setConceptLoading] = useState(false);
  const [conceptError, setConceptError] = useState('');
  const [conceptImages, setConceptImages] = useState([]);

  // Site Check (Gemini)
  const [siteFiles, setSiteFiles] = useState([]);
  const [siteNote, setSiteNote] = useState('');
  const [siteConsent, setSiteConsent] = useState(false);
  const [siteLoading, setSiteLoading] = useState(false);
  const [siteError, setSiteError] = useState('');
  const [siteReport, setSiteReport] = useState('');

  // Get buildable drawings
  const [architectsList, setArchitectsList] = useState([]);
  const [selectedArchId, setSelectedArchId] = useState('');
  const [drawingsSending, setDrawingsSending] = useState(false);
  const [drawingsMsg, setDrawingsMsg] = useState('');
  const [drawingsError, setDrawingsError] = useState('');

  // Filters for reference ideas
  const [plotFilter, setPlotFilter] = useState('all');
  const [floorsFilter, setFloorsFilter] = useState('all');
  const [styleFilter, setStyleFilter] = useState('all');

  const houseModel = useMemo(
    () =>
      buildHouseModel({
        widthFt: plotWidth,
        lengthFt: plotLength,
        floors: plotFloors,
        bedrooms: plotBedrooms,
        parking: plotParking,
        roadSide: plotRoadSide,
        vastu: plotVastu,
        northDeg: plotNorthDeg,
        budgetLakhs: plotBudgetLakhs,
        variant: layoutVariant,
        style: houseStyle,
      }),
    [
      plotWidth,
      plotLength,
      plotFloors,
      plotBedrooms,
      plotParking,
      plotRoadSide,
      plotVastu,
      plotNorthDeg,
      plotBudgetLakhs,
      layoutVariant,
      houseStyle,
    ]
  );

  // Single source of truth for Table, 2D, 3D, and PDF
  const summary = useMemo(() => summarizeHouseModel(houseModel), [houseModel]);

  const variantModels = useMemo(
    () =>
      LAYOUT_VARIANTS.map((v) => ({
        ...v,
        model: buildHouseModel({
          widthFt: plotWidth,
          lengthFt: plotLength,
          floors: plotFloors,
          bedrooms: plotBedrooms,
          parking: plotParking,
          roadSide: plotRoadSide,
          vastu: plotVastu,
          northDeg: plotNorthDeg,
          budgetLakhs: plotBudgetLakhs,
          variant: v.id,
          style: houseStyle,
        }),
      })),
    [
      plotWidth,
      plotLength,
      plotFloors,
      plotBedrooms,
      plotParking,
      plotRoadSide,
      plotVastu,
      plotNorthDeg,
      plotBudgetLakhs,
      houseStyle,
    ]
  );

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

  async function handleExplainPlan() {
    setAiError('');
    setAiLoading(true);
    try {
      const payloadPlan = {
        widthFt: houseModel.plot.widthFt,
        lengthFt: houseModel.plot.lengthFt,
        floors: houseModel.floors.length,
        bedrooms: plotBedrooms,
        budgetLakhs: houseModel.budgetLakhs,
        parking: plotParking,
        vastu: plotVastu,
        plotAreaSqFt: summary.plotAreaSqFt,
        groundBuiltUpSqFt: summary.groundBuiltUpSqFt,
        openAreaSqFt: summary.openAreaSqFt,
        totalBuiltUpSqFt: summary.totalBuiltUpSqFt,
      };
      const { data, error } = await supabase.functions.invoke('explain-plan', {
        body: { plan: payloadPlan, language: aiLanguage },
      });
      if (error) {
        setAiError(await extractFunctionError(error, text.design.explainError));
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

  async function handleGenerateConcepts() {
    setConceptError('');
    setConceptLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('concept-images', {
        body: {
          floors: houseModel.floors.length,
          bedrooms: plotBedrooms,
          style: conceptStyle,
          parking: plotParking,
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
    const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', ids);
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
        .insert({ user_id: userId, provider_id: selectedArchId, details })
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

  return (
    <main className="page-shell design-desktop-shell">
      <section className="home-intro design-page-head">
        <div>
          <h1 className="home-title">{text.design.title}</h1>
          <p className="home-subtitle">{text.design.subtitle}</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate('/studio')}
        >
          Open 3D Studio
        </button>
      </section>

      <div className="design-workspace">
        {/* LEFT: Sticky plot inputs */}
        <aside className="card design-sidebar">
          <h2 className="section-title">{text.design.plotTitle}</h2>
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
              <label htmlFor="plot-road">Road side</label>
              <select
                id="plot-road"
                value={plotRoadSide}
                onChange={(e) => setPlotRoadSide(e.target.value)}
              >
                <option value="south">South</option>
                <option value="north">North</option>
                <option value="east">East</option>
                <option value="west">West</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="plot-vastu">Vastu</label>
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

          <div className="manual-service-grid section-gap">
            <button
              type="button"
              className="btn btn-secondary btn-block"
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
        </aside>

        {/* RIGHT: Tabbed results */}
        <div className="design-main">
          <div className="design-tabs" role="tablist" aria-label="Design tools">
            {DESIGN_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`fp-tab-btn ${activeTab === tab.id ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <section className="card">
              <div className="plot-summary">
                <div><strong>Plot:</strong> {summary.plotAreaSqFt} sq ft</div>
                <div><strong>Footprint:</strong> {summary.groundBuiltUpSqFt} sq ft</div>
                <div><strong>Total Built-up:</strong> {summary.totalBuiltUpSqFt} sq ft</div>
                <div><strong>Open/Setback:</strong> {summary.openAreaSqFt} sq ft</div>
              </div>
              <p className="field-hint">{houseModel.vastuNote}</p>

              <h3 className="sub-heading section-gap">4 Valid Layout Options (same inputs)</h3>
              <div className="gallery-grid-2">
                {variantModels.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`build-option-card option-select-btn ${layoutVariant === v.id ? 'is-selected' : ''}`}
                    onClick={() => setLayoutVariant(v.id)}
                  >
                    <div className="build-option-top">
                      <strong>{v.label}</strong>
                      <span className={`budget-pill ${v.model.fitsBudget ? 'is-ok' : 'is-over'}`}>
                        {v.model.fitsBudget ? 'In budget' : 'Over budget'}
                      </span>
                    </div>
                    <span className="field-hint">
                      {v.model.floors.length} floor(s) · {v.model.totalBuiltUpSqFt} sq ft · ~₹{v.model.approxLakhs}L
                    </span>
                    <span className="build-option-text">{v.desc}</span>
                  </button>
                ))}
              </div>

              <h3 className="sub-heading section-gap">Exact Room Schedule (matches 2D, 3D &amp; PDF)</h3>
              <div className="room-table-wrap">
                <table className="room-table">
                  <thead>
                    <tr>
                      <th>Floor</th>
                      <th>Room</th>
                      <th>Size</th>
                      <th>Area</th>
                      <th>Access</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.rows.map((r) => (
                      <tr key={r.key}>
                        <td>{r.floorLabel}</td>
                        <td>{r.name}</td>
                        <td>{r.dimensions}</td>
                        <td>{r.areaSqFt} sq ft</td>
                        <td>{r.access}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {houseModel.unfitWarnings.length > 0 && (
                <div className="alert alert-error section-gap" role="alert">
                  <strong>Warnings:</strong>
                  <ul>
                    {houseModel.unfitWarnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="build-options-block section-gap">
                <h3 className="sub-heading">Get buildable drawings (Private PDF)</h3>
                <p className="field-hint">
                  Send this draft plan to an approved architect. Only you, that architect, and admin can open the PDF.
                </p>
                <div className="form-stack section-gap">
                  <button type="button" className="btn btn-secondary" onClick={handleLoadArchitects}>
                    Load Approved Architects
                  </button>
                  {architectsList.length > 0 && (
                    <div className="field">
                      <label htmlFor="draw-arch-select">Choose architect</label>
                      <select
                        id="draw-arch-select"
                        value={selectedArchId}
                        onChange={(e) => setSelectedArchId(e.target.value)}
                      >
                        {architectsList.map((a) => (
                          <option key={a.id} value={a.id}>{a.label}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSendPlanToArchitect}
                    disabled={drawingsSending || !selectedArchId}
                  >
                    {drawingsSending ? 'Sending draft plan...' : 'Send Draft Plan to Architect'}
                  </button>
                  {drawingsError && <div className="alert alert-error">{drawingsError}</div>}
                  {drawingsMsg && <div className="alert alert-success">{drawingsMsg}</div>}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'plan2d' && (
            <section className="card">
              <h2 className="section-title">2D Draft Floor Plan (to scale)</h2>
              <FloorPlan2D model={houseModel} />
            </section>
          )}

          {activeTab === 'view3d' && (
            <section className="card">
              <div className="page-header-row">
                <h2 className="section-title">3D View (matches 2D sizes)</h2>
                <button type="button" className="btn btn-secondary fp-pdf-btn" onClick={() => navigate('/studio')}>
                  Edit in Full Studio
                </button>
              </div>
              <Suspense fallback={<p className="field-hint">Loading 3D view...</p>}>
                <House3DView model={houseModel} onCapture={setCaptured3DUrl} />
              </Suspense>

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
                  />
                </div>
                <div className="house3d-actions section-gap">
                  <button type="button" className="btn btn-secondary fp-pdf-btn" onClick={handleSuggestStyles} disabled={styleLoading}>
                    {styleLoading ? 'Suggesting...' : 'Suggest 3 Styles'}
                  </button>
                  {prevStyle && (
                    <button type="button" className="btn btn-secondary fp-pdf-btn" onClick={handleUndoStyle}>
                      Undo Style
                    </button>
                  )}
                </div>
                {styleError && <div className="alert alert-error section-gap">{styleError}</div>}
                {styleOptionsAI.length > 0 && (
                  <div className="gallery-grid-3 section-gap">
                    {styleOptionsAI.map((opt) => (
                      <button key={opt.name} type="button" className="concept-plan-item" onClick={() => applyStyleOption(opt)}>
                        <span className="concept-plan-title">{opt.name}</span>
                        <span className="field-hint">
                          {opt.wallColor} · {opt.roofType} ({opt.roofColor}) · {opt.material}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {captured3DUrl && (
                <div className="build-options-block">
                  <h3 className="sub-heading">Realistic Preview (AI mood picture)</h3>
                  <img src={captured3DUrl} alt="Captured 3D screenshot" className="ref-plan-img" />
                  <label className="toggle-row section-gap">
                    <input
                      type="checkbox"
                      checked={previewConsent}
                      onChange={(e) => setPreviewConsent(e.target.checked)}
                    />
                    <span className="toggle-hint">
                      I agree to send this 3D screenshot to Cloudflare Workers AI. Not stored by PLAN ARC.
                    </span>
                  </label>
                  {previewError && <div className="alert alert-error section-gap">{previewError}</div>}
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
            </section>
          )}

          {activeTab === 'ai' && (
            <div className="form-stack">
              <section className="card">
                <h2 className="section-title">Explain My Plan (AI)</h2>
                <div className="field section-gap">
                  <label htmlFor="ai-language">{text.design.explainLangLabel}</label>
                  <select id="ai-language" value={aiLanguage} onChange={(e) => setAiLanguage(e.target.value)}>
                    <option value="en">English</option>
                    <option value="te">తెలుగు (Telugu)</option>
                    <option value="ta">தமிழ் (Tamil)</option>
                  </select>
                </div>
                <button type="button" className="btn btn-primary btn-block section-gap" onClick={handleExplainPlan} disabled={aiLoading}>
                  {aiLoading ? text.design.explainingButton : text.design.explainButton}
                </button>
                {aiError && <div className="alert alert-error section-gap">{aiError}</div>}
                {aiExplanation && (
                  <div className="ai-result-box section-gap" role="status">
                    <span className="ai-badge">{text.design.aiBadge}</span>
                    <p className="ai-result-text">{aiExplanation}</p>
                    {recommendedProviders.length > 0 && (
                      <div className="section-gap">
                        <strong>{text.design.topArchitects}</strong>
                        <ul className="plot-rooms-list">
                          {recommendedProviders.map((p) => (
                            <li key={p.id}>
                              <span>{p.name} ({p.town})</span>
                              <span>{p.avgRating ? `★ ${p.avgRating} (${p.ratingCount})` : text.search.noRatings}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </section>

              <section className="card">
                <div className="page-header-row">
                  <h2 className="section-title">3 House Concept Pictures</h2>
                  <span className="reference-pill">Concept only, not a buildable design</span>
                </div>
                <div className="field section-gap">
                  <label htmlFor="concept-style">House style</label>
                  <select id="concept-style" value={conceptStyle} onChange={(e) => setConceptStyle(e.target.value)}>
                    <option value="Modern">Modern</option>
                    <option value="Minimalist">Minimalist</option>
                    <option value="Traditional">Traditional</option>
                    <option value="Courtyard">Courtyard</option>
                  </select>
                </div>
                <button type="button" className="btn btn-secondary btn-block section-gap" onClick={handleGenerateConcepts} disabled={conceptLoading}>
                  {conceptLoading ? 'Generating 3 concepts...' : 'Generate 3 Concept Pictures'}
                </button>
                {conceptError && <div className="alert alert-error section-gap">{conceptError}</div>}
                {conceptImages.length > 0 && (
                  <div className="gallery-grid-3 section-gap">
                    {conceptImages.map((src, idx) => (
                      <div key={`c-${idx}`} className="ref-plan-card is-static">
                        <img src={src} alt={`House concept ${idx + 1}`} className="ref-plan-img" />
                        <div className="ref-plan-body">
                          <span className="reference-pill">Concept only, not a buildable design</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="card">
                <h2 className="section-title">Site Check (Land Photos)</h2>
                <p className="field-hint">Upload up to 3 land photos. Never calls land safe or good. Photos are not stored.</p>
                <form className="form-stack section-gap" onSubmit={handleSiteCheck}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={(e) => setSiteFiles(Array.from(e.target.files || []).slice(0, 3))}
                  />
                  <input
                    type="text"
                    maxLength={300}
                    value={siteNote}
                    onChange={(e) => setSiteNote(e.target.value)}
                    placeholder="Short note (optional)"
                  />
                  <label className="toggle-row">
                    <input type="checkbox" checked={siteConsent} onChange={(e) => setSiteConsent(e.target.checked)} />
                    <span className="toggle-hint">I agree these photos go to Google (Gemini) and may be used to improve its products.</span>
                  </label>
                  {siteError && <div className="alert alert-error">{siteError}</div>}
                  <button type="submit" className="btn btn-secondary btn-block" disabled={siteLoading}>
                    {siteLoading ? 'Checking photos...' : 'Run Site Check (AI)'}
                  </button>
                </form>
                {siteReport && (
                  <div className="ai-result-box section-gap">
                    <span className="ai-badge">AI suggestion, please verify</span>
                    <p className="ai-result-text">{siteReport}</p>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'ideas' && (
            <div className="form-stack">
              <section className="card">
                <div className="page-header-row">
                  <h2 className="section-title">{text.design.conceptPlansTitle}</h2>
                  <span className="reference-pill">Reference idea</span>
                </div>
                <div className="plan-filters-grid">
                  <select value={plotFilter} onChange={(e) => setPlotFilter(e.target.value)} aria-label="Filter by plot size">
                    <option value="all">All sizes</option>
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                  <select value={floorsFilter} onChange={(e) => setFloorsFilter(e.target.value)} aria-label="Filter by floors">
                    <option value="all">All floors</option>
                    <option value="1">1 Floor</option>
                    <option value="2">2 Floors</option>
                    <option value="3+">3+ Floors</option>
                  </select>
                  <select value={styleFilter} onChange={(e) => setStyleFilter(e.target.value)} aria-label="Filter by style">
                    <option value="all">All styles</option>
                    <option value="Modern">Modern</option>
                    <option value="Minimalist">Minimalist</option>
                    <option value="Traditional">Traditional</option>
                    <option value="Courtyard">Courtyard</option>
                  </select>
                </div>
                <div className="gallery-grid-3 section-gap">
                  {filteredPlans.map((plan) => (
                    <button key={plan.id} type="button" className="ref-plan-card" onClick={() => navigate(`/plans/${plan.id}`)}>
                      <img src={plan.image} alt={plan.title} className="ref-plan-img" loading="lazy" />
                      <div className="ref-plan-body">
                        <span className="reference-pill">Reference idea</span>
                        <span className="concept-plan-title">{plan.title}</span>
                        <span className="field-hint">{plan.plotSize} · {plan.floors}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section className="card">
                <div className="page-header-row">
                  <h2 className="section-title">Interior ideas</h2>
                  <span className="reference-pill">Reference idea</span>
                </div>
                <div className="gallery-grid-3 section-gap">
                  {INTERIOR_IDEAS.map((idea) => (
                    <div key={idea.id} className="ref-plan-card is-static">
                      <img src={idea.image} alt={idea.title} className="ref-plan-img" loading="lazy" />
                      <div className="ref-plan-body">
                        <span className="reference-pill">Reference idea</span>
                        <span className="concept-plan-title">{idea.title}</span>
                        <span className="field-hint">{idea.note}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

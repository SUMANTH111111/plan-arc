import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  applyStudioAction,
  createInitialStudioState,
  STUDIO_COLORS,
  STUDIO_ITEM_TEMPLATES,
} from '../lib/studioModel';
import { supabase } from '../lib/supabase';

const StudioCanvas = lazy(() => import('../components/StudioCanvas'));

export function StudioPage({ profile }) {
  const [state, setState] = useState(() => createInitialStudioState());
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [selectedId, setSelectedId] = useState('r-living');
  const [floorFilter, setFloorFilter] = useState('all');
  const [cameraMode, setCameraMode] = useState('orbit');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [mobilePanel, setMobilePanel] = useState(null); // 'items' | 'settings' | null

  // Private save state
  const [projectName, setProjectName] = useState('My 3D House Concept');
  const [saving, setSaving] = useState(false);

  // Prompt editing (Phase 4: Groq JSON actions -> validate -> preview -> apply -> undo)
  const [promptText, setPromptText] = useState('');
  const [promptLoading, setPromptLoading] = useState(false);
  const [pendingActions, setPendingActions] = useState(null);

  const selectedItem = state.items.find((i) => i.id === selectedId) || null;

  const commitState = useCallback((nextState, msg = '') => {
    setHistory((prev) => [...prev.slice(-19), state]);
    setFuture([]);
    setState(nextState);
    setErrorMsg('');
    setStatusMsg(msg);
  }, [state]);

  function runAction(action, okMsg = '') {
    const res = applyStudioAction(state, action);
    if (res.error) {
      setErrorMsg(res.error);
      setStatusMsg('');
      return;
    }
    commitState(res.state, okMsg);
    if (res.addedId) setSelectedId(res.addedId);
  }

  function handleUndo() {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [state, ...f.slice(0, 19)]);
    setState(prev);
    setErrorMsg('');
    setStatusMsg('Undid last change.');
  }

  function handleRedo() {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(-19), state]);
    setState(next);
    setErrorMsg('');
    setStatusMsg('Redid change.');
  }

  // Load user's latest private Studio save on mount (if migration was run)
  useEffect(() => {
    let active = true;
    supabase
      .from('studio_projects')
      .select('name, model_json')
      .eq('user_id', profile.id)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data?.model_json?.items) return;
        setProjectName(data.name || 'My 3D House Concept');
        setState(data.model_json);
      });
    return () => { active = false; };
  }, [profile.id]);

  async function handleSavePrivate() {
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const { error } = await supabase.from('studio_projects').insert({
        user_id: profile.id,
        name: projectName.trim() || 'My 3D House Concept',
        model_json: state,
      });
      if (error) {
        setErrorMsg(error.message || 'Could not save (run v5_studio_and_chat.sql first).');
        return;
      }
      setStatusMsg('Saved privately to your account.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePromptSubmit(event) {
    event.preventDefault();
    if (!promptText.trim()) return;
    setPromptLoading(true);
    setErrorMsg('');
    setPendingActions(null);
    try {
      const { data, error } = await supabase.functions.invoke('studio-prompt', {
        body: { prompt: promptText.trim(), items: state.items },
      });
      if (error || data?.error) {
        setErrorMsg(data?.error || error?.message || 'Could not process prompt.');
        return;
      }
      if (!Array.isArray(data?.actions) || data.actions.length === 0) {
        setErrorMsg('No valid edits suggested. Try being more specific.');
        return;
      }
      setPendingActions({
        summary: data.summary || 'Proposed edits',
        actions: data.actions,
      });
    } finally {
      setPromptLoading(false);
    }
  }

  function handleApplyPending() {
    if (!pendingActions) return;
    let draft = state;
    for (const act of pendingActions.actions) {
      const res = applyStudioAction(draft, act);
      if (res.error) {
        setErrorMsg(`Blocked: ${res.error}`);
        setPendingActions(null);
        return;
      }
      draft = res.state;
    }
    commitState(draft, `Applied: ${pendingActions.summary}`);
    setPendingActions(null);
    setPromptText('');
  }

  return (
    <main className="studio-shell">
      <div className="studio-topbar">
        <div>
          <h1 className="studio-title">3D Studio</h1>
          <span className="reference-pill">3D concept, not for construction</span>
        </div>
        <div className="studio-topbar-actions">
          <button type="button" className="fp-tab-btn" onClick={handleUndo} disabled={history.length === 0}>
            Undo
          </button>
          <button type="button" className="fp-tab-btn" onClick={handleRedo} disabled={future.length === 0}>
            Redo
          </button>
          <button
            type="button"
            className="fp-tab-btn"
            onClick={() => runAction({ type: 'toggleRoof' }, 'Toggled roof.')}
          >
            Roof: {state.roofOn ? 'ON' : 'OFF'}
          </button>
          <select
            className="lang-select"
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value)}
            aria-label="Floor view"
          >
            <option value="all">All Floors</option>
            <option value="0">Ground</option>
            <option value="1">First</option>
          </select>
          <select
            className="lang-select"
            value={cameraMode}
            onChange={(e) => setCameraMode(e.target.value)}
            aria-label="Camera mode"
          >
            <option value="orbit">3D Orbit</option>
            <option value="top">Top View</option>
            <option value="walk">Walk-Through</option>
          </select>
        </div>
      </div>

      {/* Phone panel toggles */}
      <div className="studio-mobile-toggles">
        <button
          type="button"
          className={`fp-tab-btn ${mobilePanel === 'items' ? 'is-active' : ''}`}
          onClick={() => setMobilePanel((p) => (p === 'items' ? null : 'items'))}
        >
          Items
        </button>
        <button
          type="button"
          className={`fp-tab-btn ${mobilePanel === 'settings' ? 'is-active' : ''}`}
          onClick={() => setMobilePanel((p) => (p === 'settings' ? null : 'settings'))}
        >
          Settings
        </button>
      </div>

      {errorMsg && <div className="alert alert-error studio-msg" role="alert">{errorMsg}</div>}
      {statusMsg && <div className="alert alert-success studio-msg" role="status">{statusMsg}</div>}

      <div className="studio-grid">
        {/* LEFT: Items panel */}
        <aside className={`card studio-panel ${mobilePanel === 'items' ? 'is-open' : ''}`}>
          <h2 className="section-title">Add Items</h2>
          <div className="studio-item-list">
            {STUDIO_ITEM_TEMPLATES.map((tpl) => (
              <button
                key={tpl.kind}
                type="button"
                className="fp-tab-btn studio-add-btn"
                onClick={() =>
                  runAction(
                    { type: 'add', kind: tpl.kind, label: tpl.label },
                    `Added ${tpl.label}.`
                  )
                }
              >
                + {tpl.label}
              </button>
            ))}
          </div>

          <h3 className="sub-heading section-gap">Scene Items ({state.items.length})</h3>
          <div className="studio-scene-list">
            {state.items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`studio-scene-row ${item.id === selectedId ? 'is-active' : ''}`}
                onClick={() => setSelectedId(item.id)}
              >
                <span>{item.label}</span>
                <span className="field-hint">{item.w}×{item.d}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* CENTRE: 3D Canvas */}
        <section className="studio-center">
          <Suspense fallback={<p className="field-hint">Loading 3D Studio...</p>}>
            <StudioCanvas
              state={state}
              selectedId={selectedId}
              onSelect={setSelectedId}
              floorFilter={floorFilter}
              cameraMode={cameraMode}
            />
          </Suspense>
        </section>

        {/* RIGHT: Settings & Save */}
        <aside className={`card studio-panel ${mobilePanel === 'settings' ? 'is-open' : ''}`}>
          <h2 className="section-title">Settings</h2>
          {selectedItem ? (
            <div className="form-stack section-gap">
              <div className="field">
                <label htmlFor="st-label">Label</label>
                <input
                  id="st-label"
                  type="text"
                  value={selectedItem.label}
                  onChange={(e) => runAction({ type: 'update', id: selectedItem.id, newLabel: e.target.value })}
                />
              </div>
              <div className="plot-grid">
                <div className="field">
                  <label htmlFor="st-x">X (ft)</label>
                  <input
                    id="st-x"
                    type="number"
                    value={selectedItem.x}
                    onChange={(e) => runAction({ type: 'update', id: selectedItem.id, x: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="st-z">Z (ft)</label>
                  <input
                    id="st-z"
                    type="number"
                    value={selectedItem.z}
                    onChange={(e) => runAction({ type: 'update', id: selectedItem.id, z: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="st-w">Width (ft)</label>
                  <input
                    id="st-w"
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={selectedItem.w}
                    onChange={(e) => runAction({ type: 'update', id: selectedItem.id, w: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="st-d">Depth (ft)</label>
                  <input
                    id="st-d"
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={selectedItem.d}
                    onChange={(e) => runAction({ type: 'update', id: selectedItem.id, d: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="st-rot">Rotate (°)</label>
                  <input
                    id="st-rot"
                    type="number"
                    step="15"
                    value={selectedItem.rot || 0}
                    onChange={(e) => runAction({ type: 'update', id: selectedItem.id, rot: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="st-floor">Floor</label>
                  <select
                    id="st-floor"
                    value={selectedItem.floor}
                    onChange={(e) => runAction({ type: 'update', id: selectedItem.id, floor: Number(e.target.value) })}
                  >
                    <option value={0}>Ground</option>
                    <option value={1}>First</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Color</label>
                <div className="studio-swatch-row">
                  {STUDIO_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      className="studio-swatch"
                      style={{ background: c.hex }}
                      aria-label={c.label}
                      onClick={() => runAction({ type: 'update', id: selectedItem.id, color: c.hex })}
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => runAction({ type: 'delete', id: selectedItem.id }, `Deleted ${selectedItem.label}.`)}
              >
                Delete Selected Item
              </button>
            </div>
          ) : (
            <p className="field-hint">Tap an item in the 3D view or list to edit it.</p>
          )}

          <div className="build-options-block section-gap">
            <h3 className="sub-heading">Save Privately</h3>
            <div className="field">
              <label htmlFor="st-proj-name">Project name</label>
              <input
                id="st-proj-name"
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary btn-block section-gap"
              onClick={handleSavePrivate}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Studio Scene'}
            </button>
          </div>
        </aside>
      </div>

      {/* BELOW: Prompt editing box (Phase 4) */}
      <section className="card studio-prompt-bar">
        <form className="studio-prompt-form" onSubmit={handlePromptSubmit}>
          <input
            type="text"
            maxLength={300}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder="Try: 'Make Kitchen sage color' or 'Turn roof off' or 'Add stairs'"
            disabled={promptLoading}
          />
          <button type="submit" className="btn btn-primary" disabled={promptLoading}>
            {promptLoading ? 'Thinking...' : 'Preview Edit'}
          </button>
        </form>
        {pendingActions && (
          <div className="ai-result-box section-gap">
            <span className="ai-badge">AI preview — confirm before applying</span>
            <p className="ai-result-text">
              <strong>{pendingActions.summary}</strong> ({pendingActions.actions.length} action(s))
            </p>
            <div className="house3d-actions section-gap">
              <button type="button" className="btn btn-primary fp-pdf-btn" onClick={handleApplyPending}>
                Apply Edit
              </button>
              <button type="button" className="btn btn-secondary fp-pdf-btn" onClick={() => setPendingActions(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

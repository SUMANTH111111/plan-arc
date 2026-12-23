import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  applyStudioAction,
  buildFullHouseFromRequirements,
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
  const [selectedId, setSelectedId] = useState(() => {
    const initial = createInitialStudioState();
    return initial.items[0]?.id || '';
  });
  const [floorFilter, setFloorFilter] = useState('all');
  const [cameraMode, setCameraMode] = useState('orbit');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [changeReport, setChangeReport] = useState(null); // { added: [], skipped: [] }
  const [mobilePanel, setMobilePanel] = useState(null);

  const [projectName, setProjectName] = useState('My 3D House Concept');
  const [saving, setSaving] = useState(false);

  const [promptText, setPromptText] = useState('');
  const [promptLoading, setPromptLoading] = useState(false);
  const [pendingPlan, setPendingPlan] = useState(null);

  const selectedItem = state.items.find((i) => i.id === selectedId) || null;

  const commitState = useCallback(
    (nextState, msg = '') => {
      setHistory((prev) => [...prev.slice(-19), state]);
      setFuture([]);
      setState(nextState);
      setErrorMsg('');
      setStatusMsg(msg);
    },
    [state]
  );

  function runAction(action, okMsg = '') {
    const res = applyStudioAction(state, action);
    if (res.error) {
      setErrorMsg(res.error);
      setStatusMsg('');
      return;
    }
    if (!res.changed) return;
    if (res.changes && res.changes.length > 0) {
      const summary = res.changes
        .map((c) => `${c.label}: ${c.oldW}×${c.oldD} → ${c.newW}×${c.newD} ft`)
        .join(' · ');
      commitState(res.state, okMsg ? `${okMsg} (${summary})` : summary);
    } else {
      commitState(res.state, okMsg);
    }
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

  // Load saved scene ONLY if non-empty; otherwise keep the loaded floor plan!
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
        if (!active) return;
        const saved = data?.model_json;
        if (saved && Array.isArray(saved.items) && saved.items.length > 0) {
          setProjectName(data.name || 'My 3D House Concept');
          setState({ ...saved, roofOn: Boolean(saved.roofOn) });
          setSelectedId(saved.items[0].id);
        }
      });
    return () => {
      active = false;
    };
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
        setErrorMsg(error.message || 'Could not save privately.');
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
    setStatusMsg('');
    setChangeReport(null);
    setPendingPlan(null);
    try {
      const { data, error } = await supabase.functions.invoke('studio-prompt', {
        body: { prompt: promptText.trim(), items: state.items },
      });
      if (error || data?.error) {
        let message = data?.error || error?.message || 'AI is unavailable right now';
        if (error?.context && typeof error.context.json === 'function') {
          try {
            const errBody = await error.context.json();
            if (errBody?.error || errBody?.message) {
              message = errBody.error || errBody.message;
            }
          } catch {
            // ignore
          }
        }
        setErrorMsg(message);
        return;
      }

      if (data?.mode === 'full_house' && data.requirements) {
        setPendingPlan({
          mode: 'full_house',
          summary: data.summary || 'Full house layout',
          requirements: data.requirements,
          source: data.source,
        });
        return;
      }

      if (!Array.isArray(data?.actions) || data.actions.length === 0) {
        setErrorMsg('No valid edits returned. Scene was not changed.');
        return;
      }
      setPendingPlan({
        mode: 'actions',
        summary: data.summary || 'Proposed edits',
        actions: data.actions,
        source: data.source,
      });
    } finally {
      setPromptLoading(false);
    }
  }

  function handleApplyPending() {
    if (!pendingPlan) return;
    setChangeReport(null);

      if (pendingPlan.mode === 'full_house') {
      const built = buildFullHouseFromRequirements(pendingPlan.requirements);
      if (built.cannotFit && built.cannotFit.length > 0) {
        setErrorMsg(
          `Cannot fit all required rooms cleanly: ${built.cannotFit.join(' ')} Try adding another floor or reducing bedrooms. Previous scene kept intact.`
        );
        setChangeReport({
          added: [],
          skipped: [...built.cannotFit, ...(built.adjustments || [])],
        });
        setPendingPlan(null);
        return;
      }
      if (!built.state.items || built.state.items.length === 0) {
        setErrorMsg('Could not generate valid rooms from those requirements. Scene unchanged.');
        setPendingPlan(null);
        return;
      }
      commitState(built.state, `Applied full house: ${built.summary}`);
      setSelectedId(built.state.items[0].id);
      setChangeReport({
        added: built.state.items.filter((i) => i.kind === 'room' || i.kind === 'stairs').map((i) => i.label),
        skipped: [...(built.adjustments || []), ...(built.warnings || [])],
      });
      setPendingPlan(null);
      setPromptText('');
      return;
    }

    // Small edits mode: never clear scene on failure; report every added & skipped item!
    let draft = state;
    const added = [];
    const skipped = [];
    let anyChanged = false;

    for (const act of pendingPlan.actions) {
      const res = applyStudioAction(draft, act);
      if (res.error) {
        skipped.push(`${act.label || act.type}: ${res.error}`);
      } else if (res.changed) {
        draft = res.state;
        anyChanged = true;
        if (res.changes && res.changes.length > 0) {
          added.push(
            ...res.changes.map((c) => `${c.label} (${c.oldW}×${c.oldD} → ${c.newW}×${c.newD} ft)`)
          );
        } else if (act.type === 'add') {
          added.push(act.label || act.kind);
        } else if (act.type === 'update') {
          added.push(`Updated ${act.label || 'item'}`);
        } else if (act.type === 'delete') {
          added.push(`Deleted ${act.label || 'item'}`);
        } else if (act.type === 'toggleRoof') {
          added.push(`Roof ${draft.roofOn ? 'ON' : 'OFF'}`);
        } else {
          added.push(`Updated ${act.type}`);
        }
      } else {
        skipped.push(`${act.label || act.type}: No change needed.`);
      }
    }

    if (!anyChanged) {
      setErrorMsg('No items were changed. Check skipped reasons below.');
      setStatusMsg('');
      setChangeReport({ added: [], skipped });
      setPendingPlan(null);
      return;
    }

    commitState(draft, `Applied: ${pendingPlan.summary} (${added.length} changed)`);
    setChangeReport({ added, skipped });
    setPendingPlan(null);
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
            className={`fp-tab-btn ${state.roofOn ? 'is-active' : ''}`}
            onClick={() => runAction({ type: 'toggleRoof' }, `Roof turned ${state.roofOn ? 'OFF' : 'ON'}.`)}
          >
            Roof: {state.roofOn ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className="fp-tab-btn"
            onClick={() => commitState(createInitialStudioState(), 'Reset to default floor plan.')}
          >
            Reset Plan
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

      <div className="studio-mobile-toggles">
        <button
          type="button"
          className={`fp-tab-btn ${mobilePanel === 'items' ? 'is-active' : ''}`}
          onClick={() => setMobilePanel((p) => (p === 'items' ? null : 'items'))}
        >
          Items ({state.items.length})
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

      {changeReport && (changeReport.added.length > 0 || changeReport.skipped.length > 0) && (
        <div className="card studio-msg studio-report">
          {changeReport.added.length > 0 && (
            <p className="field-hint">
              <strong>Changed/Added:</strong> {changeReport.added.join(', ')}
            </p>
          )}
          {changeReport.skipped.length > 0 && (
            <p className="field-hint text-danger">
              <strong>Notes / Adjusted / Skipped:</strong> {changeReport.skipped.join(' · ')}
            </p>
          )}
        </div>
      )}

      <div className="studio-grid">
        <aside className={`card studio-panel ${mobilePanel === 'items' ? 'is-open' : ''}`}>
          <h2 className="section-title">Add Items</h2>
          <div className="studio-item-list">
            {STUDIO_ITEM_TEMPLATES.map((tpl) => (
              <button
                key={`${tpl.kind}-${tpl.subtype || 'base'}`}
                type="button"
                className="fp-tab-btn studio-add-btn"
                onClick={() =>
                  runAction(
                    { type: 'add', kind: tpl.kind, subtype: tpl.subtype, label: tpl.label },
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
                    onChange={(e) => {
                      const nextW = Number(e.target.value);
                      if (selectedItem.kind === 'room') {
                        runAction({ type: 'resizeRoom', id: selectedItem.id, w: nextW }, 'Resized room');
                      } else {
                        runAction({ type: 'update', id: selectedItem.id, w: nextW });
                      }
                    }}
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
                    onChange={(e) => {
                      const nextD = Number(e.target.value);
                      if (selectedItem.kind === 'room') {
                        runAction({ type: 'resizeRoom', id: selectedItem.id, d: nextD }, 'Resized room');
                      } else {
                        runAction({ type: 'update', id: selectedItem.id, d: nextD });
                      }
                    }}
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
              {selectedItem.kind === 'room' && (
                <div className="house3d-actions">
                  <button
                    type="button"
                    className="fp-tab-btn"
                    onClick={() => runAction({ type: 'resizeRoom', id: selectedItem.id, factor: 1.15 }, 'Grew room ~15%')}
                  >
                    +15% Bigger
                  </button>
                  <button
                    type="button"
                    className="fp-tab-btn"
                    onClick={() => runAction({ type: 'resizeRoom', id: selectedItem.id, factor: 0.85 }, 'Shrank room ~15%')}
                  >
                    -15% Smaller
                  </button>
                </div>
              )}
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

      <section className="card studio-prompt-bar">
        <form className="studio-prompt-form" onSubmit={handlePromptSubmit}>
          <input
            type="text"
            maxLength={400}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder="Try: '30x40 2 floor 3BHK with car parking east road' OR 'Make Kitchen sage color'"
            disabled={promptLoading}
          />
          <button type="submit" className="btn btn-primary" disabled={promptLoading}>
            {promptLoading ? 'Thinking...' : 'Preview Edit'}
          </button>
        </form>
        {pendingPlan && (
          <div className="ai-result-box section-gap">
            <span className="ai-badge">
              AI preview ({pendingPlan.source || 'AI'}) — confirm before applying
            </span>
            <p className="ai-result-text">
              <strong>{pendingPlan.summary}</strong>{' '}
              {pendingPlan.mode === 'full_house'
                ? '(full house placed by layout engine)'
                : `(${pendingPlan.actions.length} edit action(s))`}
            </p>
            {pendingPlan.mode === 'actions' && (() => {
              let sim = state;
              const lines = [];
              for (const act of pendingPlan.actions) {
                const r = applyStudioAction(sim, act);
                if (r.error) lines.push(`⚠ ${act.label || act.type}: ${r.error}`);
                else if (r.changes && r.changes.length > 0) {
                  sim = r.state;
                  lines.push(...r.changes.map((c) => `${c.label}: ${c.oldW}×${c.oldD} → ${c.newW}×${c.newD} ft`));
                }
              }
              return lines.length > 0 ? (
                <ul className="field-hint" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {lines.map((l, idx) => <li key={idx}>{l}</li>)}
                </ul>
              ) : null;
            })()}
            <div className="house3d-actions section-gap">
              <button type="button" className="btn btn-primary fp-pdf-btn" onClick={handleApplyPending}>
                Apply Edit
              </button>
              <button type="button" className="btn btn-secondary fp-pdf-btn" onClick={() => setPendingPlan(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

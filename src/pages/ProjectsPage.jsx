import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { estimateMaterials, MATERIAL_ASSUMPTIONS } from '../lib/materialEstimate';
import { compressImageUnder1MB } from '../lib/photos';
import { supabase } from '../lib/supabase';

const DEFAULT_STAGES = [
  'Foundation',
  'Plinth & Columns',
  'Roof Slab',
  'Brickwork & Plaster',
  'Electrical & Plumbing',
  'Flooring & Paint',
];

const PROJECT_PHOTOS_BUCKET = 'project-photos';

export function ProjectsPage({ profile }) {
  const { t } = useLanguage();
  const [projects, setProjects] = useState([]);
  const [activeId, setActiveId] = useState('');
  const [stages, setStages] = useState([]);
  const [entries, setEntries] = useState([]);
  const [signedUrls, setSignedUrls] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create project form
  const [newTitle, setNewTitle] = useState('');
  const [newBudget, setNewBudget] = useState('2500000');
  const [creating, setCreating] = useState(false);

  // Add diary/expense entry form
  const [entryNote, setEntryNote] = useState('');
  const [entryExpense, setEntryExpense] = useState('');
  const [entryFile, setEntryFile] = useState(null);
  const [addingEntry, setAddingEntry] = useState(false);

  // Material estimator
  const [estArea, setEstArea] = useState(1200);
  const materials = useMemo(() => estimateMaterials(estArea), [estArea]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: fetchErr } = await supabase
      .from('projects')
      .select('id, title, budget, created_at')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false });

    if (fetchErr) {
      setError(fetchErr.message || 'Could not load projects (make sure v3_projects.sql migration was run).');
      setLoading(false);
      return;
    }

    const list = data || [];
    setProjects(list);
    setActiveId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0]?.id || ''));
    setLoading(false);
  }, [profile.id]);

  const fetchProjectDetails = useCallback(async (projectId) => {
    if (!projectId) {
      setStages([]);
      setEntries([]);
      setSignedUrls({});
      return;
    }

    const [{ data: stageRows }, { data: entryRows }] = await Promise.all([
      supabase
        .from('project_stages')
        .select('id, name, status, sort_order')
        .eq('project_id', projectId)
        .order('sort_order', { ascending: true }),
      supabase
        .from('project_entries')
        .select('id, note, expense_amount, photo_path, created_at')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false }),
    ]);

    setStages(stageRows || []);
    const list = entryRows || [];
    setEntries(list);

    const nextUrls = {};
    await Promise.all(
      list
        .filter((e) => e.photo_path)
        .map(async (e) => {
          const { data } = await supabase.storage
            .from(PROJECT_PHOTOS_BUCKET)
            .createSignedUrl(e.photo_path, 3600);
          if (data?.signedUrl) nextUrls[e.id] = data.signedUrl;
        })
    );
    setSignedUrls(nextUrls);
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    fetchProjectDetails(activeId);
  }, [activeId, fetchProjectDetails]);

  async function handleCreateProject(event) {
    event.preventDefault();
    const title = newTitle.trim();
    const budget = Math.max(0, Math.round(Number(newBudget) || 0));
    if (!title) {
      setError('Please enter a project name.');
      return;
    }
    setError('');
    setCreating(true);
    try {
      const { data: created, error: createErr } = await supabase
        .from('projects')
        .insert({ user_id: profile.id, title, budget })
        .select('id, title, budget, created_at')
        .single();

      if (createErr) {
        setError(createErr.message);
        return;
      }

      await supabase.from('project_stages').insert(
        DEFAULT_STAGES.map((name, idx) => ({
          project_id: created.id,
          name,
          status: 'todo',
          sort_order: idx,
        }))
      );

      setNewTitle('');
      setProjects((prev) => [created, ...prev]);
      setActiveId(created.id);
    } finally {
      setCreating(false);
    }
  }

  async function cycleStageStatus(stage) {
    const next = stage.status === 'todo' ? 'doing' : stage.status === 'doing' ? 'done' : 'todo';
    const { data, error: updErr } = await supabase
      .from('project_stages')
      .update({ status: next })
      .eq('id', stage.id)
      .select('id, status')
      .single();
    if (!updErr && data) {
      setStages((prev) => prev.map((s) => (s.id === data.id ? { ...s, status: data.status } : s)));
    }
  }

  async function handleAddEntry(event) {
    event.preventDefault();
    if (!activeId) return;
    const note = entryNote.trim();
    if (!note) {
      setError('Please add a short diary note.');
      return;
    }
    const expenseAmount = Math.max(0, Math.round(Number(entryExpense) || 0));
    setError('');
    setAddingEntry(true);
    try {
      let photoPath = null;
      if (entryFile) {
        const { blob, mimeType } = await compressImageUnder1MB(entryFile);
        const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
        photoPath = `${profile.id}/${activeId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from(PROJECT_PHOTOS_BUCKET)
          .upload(photoPath, blob, { contentType: mimeType, upsert: false });
        if (upErr) {
          setError(upErr.message || 'Could not upload private photo.');
          return;
        }
      }

      const { error: insErr } = await supabase.from('project_entries').insert({
        project_id: activeId,
        note,
        expense_amount: expenseAmount,
        photo_path: photoPath,
      });
      if (insErr) {
        setError(insErr.message);
        return;
      }

      setEntryNote('');
      setEntryExpense('');
      setEntryFile(null);
      await fetchProjectDetails(activeId);
    } finally {
      setAddingEntry(false);
    }
  }

  const activeProject = projects.find((p) => p.id === activeId) || null;
  const totalSpent = entries.reduce((sum, e) => sum + (Number(e.expense_amount) || 0), 0);
  const remainingBudget = activeProject ? activeProject.budget - totalSpent : 0;

  return (
    <main className="page-shell home-shell">
      <section className="home-intro">
        <h1 className="home-title">{t.projects.title}</h1>
        <p className="home-subtitle">{t.projects.subtitle}</p>
      </section>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="card">
        <h2 className="section-title">{t.projects.createTitle}</h2>
        <form className="form-stack" onSubmit={handleCreateProject}>
          <div className="field">
            <label htmlFor="proj-title">Project name</label>
            <input
              id="proj-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. 30x40 East Home"
              disabled={creating}
            />
          </div>
          <div className="field">
            <label htmlFor="proj-budget">Budget (₹)</label>
            <input
              id="proj-budget"
              type="number"
              min="0"
              value={newBudget}
              onChange={(e) => setNewBudget(e.target.value)}
              disabled={creating}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={creating}>
            {creating ? t.common.loading : t.projects.createButton}
          </button>
        </form>
      </section>

      {!loading && projects.length > 0 && (
        <section className="card section-gap">
          <div className="field">
            <label htmlFor="proj-select">Active project</label>
            <select
              id="proj-select"
              value={activeId}
              onChange={(e) => setActiveId(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {activeProject && (
            <div className="plot-summary section-gap">
              <div>
                <strong>Budget:</strong> ₹{activeProject.budget.toLocaleString('en-IN')}
              </div>
              <div>
                <strong>Spent:</strong> ₹{totalSpent.toLocaleString('en-IN')}
              </div>
              <div>
                <strong>Remaining:</strong>{' '}
                <span className={remainingBudget < 0 ? 'text-danger' : ''}>
                  ₹{remainingBudget.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}

          <h3 className="sub-heading">Stages (tap to cycle status)</h3>
          <div className="stage-list">
            {stages.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`stage-chip is-${s.status}`}
                onClick={() => cycleStageStatus(s)}
              >
                <span>{s.name}</span>
                <span className="stage-status">{s.status.toUpperCase()}</span>
              </button>
            ))}
          </div>

          <h3 className="sub-heading section-gap">Diary, Expenses & Private Photos</h3>
          <form className="form-stack" onSubmit={handleAddEntry}>
            <div className="field">
              <label htmlFor="entry-note">Note</label>
              <input
                id="entry-note"
                type="text"
                maxLength={500}
                value={entryNote}
                onChange={(e) => setEntryNote(e.target.value)}
                placeholder="e.g. Paid advance for sand & bricks"
                disabled={addingEntry}
              />
            </div>
            <div className="field">
              <label htmlFor="entry-expense">Expense (₹, optional)</label>
              <input
                id="entry-expense"
                type="number"
                min="0"
                value={entryExpense}
                onChange={(e) => setEntryExpense(e.target.value)}
                placeholder="0"
                disabled={addingEntry}
              />
            </div>
            <div className="field">
              <label htmlFor="entry-photo">Private photo (only you can see)</label>
              <input
                id="entry-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setEntryFile(e.target.files?.[0] || null)}
                disabled={addingEntry}
              />
            </div>
            <button type="submit" className="btn btn-secondary btn-block" disabled={addingEntry}>
              {addingEntry ? 'Saving...' : 'Add Entry'}
            </button>
          </form>

          {entries.length > 0 && (
            <div className="entry-list section-gap">
              {entries.map((entry) => (
                <div key={entry.id} className="entry-card">
                  <div className="build-option-top">
                    <span>{entry.note}</span>
                    {entry.expense_amount > 0 && (
                      <strong>₹{entry.expense_amount.toLocaleString('en-IN')}</strong>
                    )}
                  </div>
                  {signedUrls[entry.id] && (
                    <img
                      src={signedUrls[entry.id]}
                      alt="Private project progress"
                      className="entry-photo"
                      loading="lazy"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="card section-gap" aria-labelledby="material-est-heading">
        <div className="page-header-row">
          <h2 id="material-est-heading" className="section-title">
            {t.projects.materialTitle}
          </h2>
          <span className="reference-pill">{t.projects.approxBadge}</span>
        </div>
        <div className="field">
          <label htmlFor="est-area">Total built-up area (sq ft)</label>
          <input
            id="est-area"
            type="number"
            min="100"
            max="20000"
            value={estArea}
            onChange={(e) => setEstArea(e.target.value)}
          />
        </div>
        <ul className="plot-rooms-list section-gap">
          {materials.items.map((item) => (
            <li key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </li>
          ))}
        </ul>
        <p className="field-hint">Assumptions (verify exact BOQ with your engineer):</p>
        <ul className="plan-rooms-list">
          {MATERIAL_ASSUMPTIONS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}

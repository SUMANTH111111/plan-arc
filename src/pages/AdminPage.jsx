import { useCallback, useEffect, useState } from 'react';
import { StateMessage } from '../components/StateMessage';
import { supabase } from '../lib/supabase';
import { text } from '../text/en';

function buildTapCounts(tapRows) {
  const counts = {};
  for (const row of tapRows || []) {
    const id = row.provider_id;
    if (!id) continue;
    if (!counts[id]) {
      counts[id] = { call: 0, whatsapp: 0, total: 0 };
    }
    if (row.kind === 'call') {
      counts[id].call += 1;
    } else if (row.kind === 'whatsapp') {
      counts[id].whatsapp += 1;
    }
    counts[id].total += 1;
  }
  return counts;
}

export function AdminPage() {
  const [providers, setProviders] = useState([]);
  const [tapCounts, setTapCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [updatingId, setUpdatingId] = useState(null);
  const [actionError, setActionError] = useState('');

  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setActionError('');

    const [providersResult, tapsResult] = await Promise.all([
      supabase
        .from('providers')
        .select('id, service, town, about, approved')
        .order('approved', { ascending: true })
        .order('town', { ascending: true }),
      supabase.from('contact_taps').select('provider_id, kind'),
    ]);

    if (providersResult.error) {
      setLoadError(providersResult.error.message || text.admin.loadError);
      setLoading(false);
      return;
    }

    if (tapsResult.error) {
      setLoadError(tapsResult.error.message || text.admin.loadError);
      setLoading(false);
      return;
    }

    const providerRows = providersResult.data || [];
    const counts = buildTapCounts(tapsResult.data);

    if (providerRows.length === 0) {
      setProviders([]);
      setTapCounts(counts);
      setLoading(false);
      return;
    }

    const ids = providerRows.map((row) => row.id);
    const { data: profileRows, error: profilesError } = await supabase
      .from('profiles')
      .select('id, full_name, phone')
      .in('id', ids);

    if (profilesError) {
      setLoadError(profilesError.message || text.admin.loadError);
      setLoading(false);
      return;
    }

    const profileMap = new Map(
      (profileRows || []).map((row) => [row.id, row])
    );

    const merged = providerRows.map((row) => {
      const profile = profileMap.get(row.id);
      return {
        ...row,
        full_name: profile?.full_name || text.admin.unnamedProvider,
        phone: profile?.phone || '',
      };
    });

    setProviders(merged);
    setTapCounts(counts);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  async function toggleApproval(provider) {
    setActionError('');
    setUpdatingId(provider.id);

    const nextApproved = !provider.approved;
    const { data, error } = await supabase
      .from('providers')
      .update({ approved: nextApproved })
      .eq('id', provider.id)
      .select('id, approved')
      .single();

    if (error) {
      setActionError(error.message || text.admin.updateError);
      setUpdatingId(null);
      return;
    }

    setProviders((prev) =>
      prev.map((item) =>
        item.id === data.id ? { ...item, approved: Boolean(data.approved) } : item
      )
    );
    setUpdatingId(null);
  }

  if (loading) {
    return (
      <main className="page-shell">
        <StateMessage kind="loading" message={text.admin.loading} />
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="page-shell">
        <StateMessage
          kind="error"
          title={text.admin.loadError}
          message={loadError}
          actionLabel={text.common.retry}
          onAction={fetchAdminData}
        />
      </main>
    );
  }

  const countLabel =
    providers.length === 1
      ? text.admin.providerCountOne
      : text.admin.providerCountMany.replace('{count}', String(providers.length));

  return (
    <main className="page-shell">
      <div className="admin-heading">
        <h1 className="page-title">{text.admin.title}</h1>
        {providers.length > 0 && (
          <p className="results-count" role="status">
            {countLabel}
          </p>
        )}
      </div>

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      {providers.length === 0 ? (
        <StateMessage
          kind="empty"
          title={text.admin.emptyTitle}
          message={text.admin.emptyBody}
        />
      ) : (
        <div className="provider-list">
          {providers.map((provider) => {
            const isApproved = Boolean(provider.approved);
            const isUpdating = updatingId === provider.id;
            const counts = tapCounts[provider.id] || {
              call: 0,
              whatsapp: 0,
              total: 0,
            };

            return (
              <article key={provider.id} className="card provider-card">
                <div className="provider-card-header">
                  <h2 className="provider-name">{provider.full_name}</h2>
                  <span
                    className={`status-badge ${isApproved ? 'status-approved' : 'status-pending'}`}
                  >
                    {isApproved
                      ? text.admin.statusApproved
                      : text.admin.statusPending}
                  </span>
                </div>

                <p className="provider-meta">
                  {text.services[provider.service] || provider.service} ·{' '}
                  {provider.town}
                  {provider.phone ? ` · +91 ${provider.phone}` : ''}
                </p>

                {provider.about && (
                  <p className="provider-about">{provider.about}</p>
                )}

                <div className="tap-counts">
                  <div className="tap-stat">
                    <span className="tap-stat-value">{counts.call}</span>
                    <span className="tap-stat-label">{text.admin.callsLabel}</span>
                  </div>
                  <div className="tap-stat">
                    <span className="tap-stat-value">{counts.whatsapp}</span>
                    <span className="tap-stat-label">
                      {text.admin.whatsappLabel}
                    </span>
                  </div>
                  <div className="tap-stat">
                    <span className="tap-stat-value">{counts.total}</span>
                    <span className="tap-stat-label">{text.admin.totalLabel}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className={`btn btn-block admin-action-btn ${isApproved ? 'btn-secondary' : 'btn-primary'}`}
                  onClick={() => toggleApproval(provider)}
                  disabled={isUpdating}
                >
                  {isUpdating
                    ? text.admin.updatingButton
                    : isApproved
                      ? text.admin.unapproveButton
                      : text.admin.approveButton}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

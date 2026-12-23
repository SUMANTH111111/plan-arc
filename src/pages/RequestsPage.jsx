import { useCallback, useEffect, useState } from 'react';
import { StateMessage } from '../components/StateMessage';
import { buildTelLink, buildWhatsAppLink } from '../lib/phone';
import { supabase } from '../lib/supabase';
import { text } from '../text/en';

export function RequestsPage({ profile }) {
  const isClient = profile.role === 'client';
  const [requests, setRequests] = useState([]);
  const [senderMap, setSenderMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [actionError, setActionError] = useState('');

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setActionError('');

    const column = isClient ? 'provider_id' : 'user_id';
    const { data, error } = await supabase
      .from('requests')
      .select('id, user_id, provider_id, details, status, created_at')
      .eq(column, profile.id)
      .order('created_at', { ascending: false });

    if (error) {
      setLoadError(error.message || text.requests.loadError);
      setLoading(false);
      return;
    }

    const rows = data || [];
    setRequests(rows);

    // For providers, fetch sender name & phone for active (sent/accepted) requests.
    if (isClient && rows.length > 0) {
      const activeUserIds = [
        ...new Set(
          rows
            .filter((r) => r.status === 'sent' || r.status === 'accepted')
            .map((r) => r.user_id)
        ),
      ];

      if (activeUserIds.length > 0) {
        const { data: profileRows } = await supabase
          .from('profiles')
          .select('id, full_name, phone')
          .in('id', activeUserIds);

        const nextMap = {};
        for (const p of profileRows || []) {
          nextMap[p.id] = p;
        }
        setSenderMap(nextMap);
      } else {
        setSenderMap({});
      }
    } else {
      setSenderMap({});
    }

    setLoading(false);
  }, [isClient, profile.id]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  async function updateStatus(requestId, nextStatus) {
    setActionError('');
    setUpdatingId(requestId);

    const { data, error } = await supabase
      .from('requests')
      .update({ status: nextStatus })
      .eq('id', requestId)
      .select('id, status')
      .single();

    setUpdatingId(null);
    if (error) {
      setActionError(error.message || text.common.genericError);
      return;
    }

    setRequests((prev) =>
      prev.map((item) =>
        item.id === data.id ? { ...item, status: data.status } : item
      )
    );
  }

  if (loading) {
    return (
      <main className="page-shell home-shell">
        <StateMessage kind="loading" message={text.requests.loading} />
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="page-shell home-shell">
        <StateMessage
          kind="error"
          title={text.requests.loadError}
          message={loadError}
          actionLabel={text.common.retry}
          onAction={fetchRequests}
        />
      </main>
    );
  }

  return (
    <main className="page-shell home-shell">
      <h1 className="page-title">
        {isClient ? text.requests.titleClient : text.requests.titleUser}
      </h1>

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      {requests.length === 0 ? (
        <StateMessage
          kind="empty"
          title={
            isClient
              ? text.requests.emptyClientTitle
              : text.requests.emptyUserTitle
          }
          message={
            isClient
              ? text.requests.emptyClientBody
              : text.requests.emptyUserBody
          }
        />
      ) : (
        <div className="provider-list">
          {requests.map((req) => {
            const isUpdating = updatingId === req.id;
            const statusLabel = text.requests.status[req.status] || req.status;
            const isActiveForClient =
              isClient && (req.status === 'sent' || req.status === 'accepted');
            const sender = isActiveForClient ? senderMap[req.user_id] : null;

            return (
              <article key={req.id} className="card provider-card">
                <div className="provider-card-header">
                  <span className="plan-card-meta">
                    #{req.id} · {new Date(req.created_at).toLocaleDateString()}
                  </span>
                  <span
                    className={`status-badge ${
                      req.status === 'accepted' || req.status === 'done'
                        ? 'status-approved'
                        : ''
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>

                {isActiveForClient && (
                  <p className="provider-name">
                    {sender?.full_name || text.requests.senderUnknown}
                  </p>
                )}

                <p className="provider-about">{req.details}</p>

                {isActiveForClient && sender?.phone && (
                  <div className="contact-actions">
                    <a
                      className="btn btn-call"
                      href={buildTelLink(sender.phone)}
                    >
                      {text.search.callButton}
                    </a>
                    <a
                      className="btn btn-whatsapp"
                      href={buildWhatsAppLink(sender.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {text.search.whatsappButton}
                    </a>
                  </div>
                )}

                {isClient && req.status === 'sent' && (
                  <div className="contact-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => updateStatus(req.id, 'accepted')}
                      disabled={isUpdating}
                    >
                      {isUpdating
                        ? text.requests.updating
                        : text.requests.acceptButton}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => updateStatus(req.id, 'cancelled')}
                      disabled={isUpdating}
                    >
                      {text.requests.cancelButton}
                    </button>
                  </div>
                )}

                {isClient && req.status === 'accepted' && (
                  <button
                    type="button"
                    className="btn btn-primary btn-block admin-action-btn"
                    onClick={() => updateStatus(req.id, 'done')}
                    disabled={isUpdating}
                  >
                    {isUpdating
                      ? text.requests.updating
                      : text.requests.doneButton}
                  </button>
                )}

                {!isClient && req.status === 'sent' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-block admin-action-btn"
                    onClick={() => updateStatus(req.id, 'cancelled')}
                    disabled={isUpdating}
                  >
                    {isUpdating
                      ? text.requests.updating
                      : text.requests.cancelButton}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

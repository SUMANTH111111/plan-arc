import { useCallback, useEffect, useState } from 'react';
import { StateMessage } from '../components/StateMessage';
import { buildTelLink, buildWhatsAppLink } from '../lib/phone';
import { supabase } from '../lib/supabase';
import { text } from '../text/en';

export function RequestsPage({ profile }) {
  const isClient = profile.role === 'client';
  const [requests, setRequests] = useState([]);
  const [senderMap, setSenderMap] = useState({});
  const [quotesByRequest, setQuotesByRequest] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [actionError, setActionError] = useState('');

  // Quote form state (provider)
  const [quoteFormOpenId, setQuoteFormOpenId] = useState(null);
  const [quotePrice, setQuotePrice] = useState('');
  const [quoteNote, setQuoteNote] = useState('');
  const [quoteSending, setQuoteSending] = useState(false);
  const [quoteError, setQuoteError] = useState('');

  // Quote accept confirmation & update state (user)
  const [confirmAcceptQuoteId, setConfirmAcceptQuoteId] = useState(null);
  const [updatingQuoteId, setUpdatingQuoteId] = useState(null);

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

    if (rows.length > 0) {
      const requestIds = rows.map((r) => r.id);
      const { data: quoteRows } = await supabase
        .from('quotes')
        .select('id, request_id, price, note, status, created_at')
        .in('request_id', requestIds)
        .order('created_at', { ascending: false });

      const grouped = {};
      for (const q of quoteRows || []) {
        if (!grouped[q.request_id]) {
          grouped[q.request_id] = [];
        }
        grouped[q.request_id].push(q);
      }
      setQuotesByRequest(grouped);
    } else {
      setQuotesByRequest({});
    }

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

  function openQuoteForm(requestId) {
    setQuoteFormOpenId((prev) => (prev === requestId ? null : requestId));
    setQuotePrice('');
    setQuoteNote('');
    setQuoteError('');
  }

  async function handleSendQuote(event, requestId) {
    event.preventDefault();
    setQuoteError('');

    const parsedPrice = Number(quotePrice.trim());
    if (!Number.isInteger(parsedPrice) || parsedPrice <= 0) {
      setQuoteError(text.requests.quotes.priceInvalid);
      return;
    }

    const trimmedNote = quoteNote.trim();
    if (!trimmedNote) {
      setQuoteError(text.requests.quotes.noteRequired);
      return;
    }

    setQuoteSending(true);
    // Insert only request_id, price, note (DB sets status = 'sent').
    const { data, error } = await supabase
      .from('quotes')
      .insert({
        request_id: requestId,
        price: parsedPrice,
        note: trimmedNote,
      })
      .select('id, request_id, price, note, status, created_at')
      .single();

    setQuoteSending(false);
    if (error) {
      setQuoteError(error.message || text.common.genericError);
      return;
    }

    setQuotesByRequest((prev) => ({
      ...prev,
      [requestId]: [data, ...(prev[requestId] || [])],
    }));
    setQuoteFormOpenId(null);
    setQuotePrice('');
    setQuoteNote('');
  }

  async function updateQuoteStatus(quoteId, requestId, nextStatus) {
    setActionError('');
    setUpdatingQuoteId(quoteId);

    // Update only status.
    const { data, error } = await supabase
      .from('quotes')
      .update({ status: nextStatus })
      .eq('id', quoteId)
      .select('id, status')
      .single();

    setUpdatingQuoteId(null);
    setConfirmAcceptQuoteId(null);

    if (error) {
      setActionError(error.message || text.common.genericError);
      return;
    }

    setQuotesByRequest((prev) => ({
      ...prev,
      [requestId]: (prev[requestId] || []).map((q) =>
        q.id === data.id ? { ...q, status: data.status } : q
      ),
    }));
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
            const reqQuotes = quotesByRequest[req.id] || [];
            const hasOpenOrAcceptedQuote = reqQuotes.some(
              (q) => q.status === 'sent' || q.status === 'accepted'
            );
            const canSendQuote =
              isActiveForClient && !hasOpenOrAcceptedQuote;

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

                {reqQuotes.length > 0 && (
                  <div className="quotes-section">
                    {reqQuotes.map((quote) => {
                      const qStatusLabel =
                        text.requests.quotes.status[quote.status] ||
                        quote.status;
                      const isQuoteUpdating = updatingQuoteId === quote.id;
                      const isConfirming = confirmAcceptQuoteId === quote.id;

                      return (
                        <div key={quote.id} className="quote-box">
                          <div className="provider-card-header">
                            <span className="quote-price">
                              ₹{Number(quote.price).toLocaleString('en-IN')}
                            </span>
                            <span
                              className={`status-badge ${
                                quote.status === 'accepted'
                                  ? 'status-approved'
                                  : ''
                              }`}
                            >
                              {qStatusLabel}
                            </span>
                          </div>
                          <p className="quote-note">{quote.note}</p>

                          {!isClient && quote.status === 'sent' && (
                            isConfirming ? (
                              <div className="quote-confirm-box">
                                <p className="field-hint">
                                  {text.requests.quotes.confirmPrompt.replace(
                                    '{price}',
                                    Number(quote.price).toLocaleString('en-IN')
                                  )}
                                </p>
                                <div className="contact-actions">
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={() =>
                                      updateQuoteStatus(
                                        quote.id,
                                        req.id,
                                        'accepted'
                                      )
                                    }
                                    disabled={isQuoteUpdating}
                                  >
                                    {isQuoteUpdating
                                      ? text.requests.updating
                                      : text.requests.quotes.confirmAccept}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setConfirmAcceptQuoteId(null)}
                                    disabled={isQuoteUpdating}
                                  >
                                    {text.requests.quotes.confirmCancel}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="contact-actions">
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  onClick={() =>
                                    setConfirmAcceptQuoteId(quote.id)
                                  }
                                  disabled={isQuoteUpdating}
                                >
                                  {text.requests.quotes.acceptButton}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  onClick={() =>
                                    updateQuoteStatus(
                                      quote.id,
                                      req.id,
                                      'declined'
                                    )
                                  }
                                  disabled={isQuoteUpdating}
                                >
                                  {text.requests.quotes.declineButton}
                                </button>
                              </div>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {canSendQuote && (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary btn-block admin-action-btn"
                      onClick={() => openQuoteForm(req.id)}
                    >
                      {text.requests.quotes.sendButton}
                    </button>

                    {quoteFormOpenId === req.id && (
                      <form
                        className="request-inline-form"
                        onSubmit={(e) => handleSendQuote(e, req.id)}
                      >
                        {quoteError && (
                          <div className="alert alert-error" role="alert">
                            {quoteError}
                          </div>
                        )}
                        <div className="field">
                          <label htmlFor={`quote-price-${req.id}`}>
                            {text.requests.quotes.priceLabel}
                          </label>
                          <input
                            id={`quote-price-${req.id}`}
                            type="number"
                            inputMode="numeric"
                            min="1"
                            step="1"
                            value={quotePrice}
                            onChange={(e) => setQuotePrice(e.target.value)}
                            placeholder={text.requests.quotes.pricePlaceholder}
                            disabled={quoteSending}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`quote-note-${req.id}`}>
                            {text.requests.quotes.noteLabel}
                          </label>
                          <textarea
                            id={`quote-note-${req.id}`}
                            rows={2}
                            value={quoteNote}
                            onChange={(e) => setQuoteNote(e.target.value)}
                            placeholder={text.requests.quotes.notePlaceholder}
                            disabled={quoteSending}
                          />
                        </div>
                        <button
                          type="submit"
                          className="btn btn-primary btn-block"
                          disabled={quoteSending}
                        >
                          {quoteSending
                            ? text.requests.quotes.sendingButton
                            : text.requests.quotes.sendButton}
                        </button>
                      </form>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

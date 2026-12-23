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

  // Rating state (user, after done)
  const [ratingsByRequest, setRatingsByRequest] = useState({});
  const [ratingStars, setRatingStars] = useState({});
  const [ratingComments, setRatingComments] = useState({});
  const [ratingSendingId, setRatingSendingId] = useState(null);
  const [ratingErrorByReq, setRatingErrorByReq] = useState({});

  // V3 Digital Agreement & No-show reporting state
  const [agreementsByReq, setAgreementsByReq] = useState({});
  const [noShowsByReq, setNoShowsByReq] = useState({});
  const [noShowReasonByReq, setNoShowReasonByReq] = useState({});
  const [busyExtraId, setBusyExtraId] = useState(null);

  // V4 Buildable Drawings state
  const [drawingsByReq, setDrawingsByReq] = useState({});
  const [drawingPdfUrls, setDrawingPdfUrls] = useState({});
  const [uploadingDrawingId, setUploadingDrawingId] = useState(null);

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

      const { data: ratingRows } = await supabase
        .from('ratings')
        .select('request_id, provider_id, stars, comment')
        .in('request_id', requestIds);

      const nextRatings = {};
      for (const r of ratingRows || []) {
        nextRatings[r.request_id] = r;
      }
      setRatingsByRequest(nextRatings);

      // Load optional V3 agreements & no-show reports (ignore if migration not run yet).
      const [{ data: agRows }, { data: nsRows }, { data: drwRows }] = await Promise.all([
        supabase
          .from('agreements')
          .select('id, request_id, terms_text, amount_rupees, user_accepted, provider_accepted, locked, paid_confirmed, received_confirmed, status')
          .in('request_id', requestIds),
        supabase
          .from('no_show_reports')
          .select('request_id, reason')
          .in('request_id', requestIds)
          .eq('reporter_id', profile.id),
        supabase
          .from('plan_drawings')
          .select('id, request_id, house_model_json, pdf_path')
          .in('request_id', requestIds),
      ]);
      const nextAg = {};
      for (const a of agRows || []) nextAg[a.request_id] = a;
      setAgreementsByReq(nextAg);
      const nextNs = {};
      for (const n of nsRows || []) nextNs[n.request_id] = n;
      setNoShowsByReq(nextNs);

      const nextDrw = {};
      for (const d of drwRows || []) nextDrw[d.request_id] = d;
      setDrawingsByReq(nextDrw);

      const nextPdfUrls = {};
      await Promise.all(
        (drwRows || [])
          .filter((d) => d.pdf_path)
          .map(async (d) => {
            const { data: signed } = await supabase.storage
              .from('buildable-drawings')
              .createSignedUrl(d.pdf_path, 3600);
            if (signed?.signedUrl) nextPdfUrls[d.request_id] = signed.signedUrl;
          })
      );
      setDrawingPdfUrls(nextPdfUrls);
    } else {
      setQuotesByRequest({});
      setRatingsByRequest({});
      setAgreementsByReq({});
      setNoShowsByReq({});
      setDrawingsByReq({});
      setDrawingPdfUrls({});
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

  async function handleSubmitRating(event, req) {
    event.preventDefault();
    const stars = Number(ratingStars[req.id] || 0);
    const comment = (ratingComments[req.id] || '').trim();

    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      setRatingErrorByReq((prev) => ({
        ...prev,
        [req.id]: text.requests.ratings.starsRequired,
      }));
      return;
    }

    if (comment.length > 300) {
      setRatingErrorByReq((prev) => ({
        ...prev,
        [req.id]: text.requests.ratings.commentTooLong,
      }));
      return;
    }

    setRatingErrorByReq((prev) => ({ ...prev, [req.id]: '' }));
    setRatingSendingId(req.id);

    const { data, error } = await supabase
      .from('ratings')
      .insert({
        request_id: req.id,
        provider_id: req.provider_id,
        stars,
        comment,
      })
      .select('request_id, provider_id, stars, comment')
      .single();

    setRatingSendingId(null);
    if (error) {
      setRatingErrorByReq((prev) => ({
        ...prev,
        [req.id]: error.message || text.requests.ratings.submitError,
      }));
      return;
    }

    setRatingsByRequest((prev) => ({ ...prev, [req.id]: data }));
  }

  async function handleCreateAgreement(req) {
    setActionError('');
    setBusyExtraId(req.id);
    const acceptedQuote = (quotesByRequest[req.id] || []).find((q) => q.status === 'accepted');
    const amount = acceptedQuote ? Number(acceptedQuote.price) || 0 : 0;
    const termsText = [
      `Demo Work Agreement (not legally checked)`,
      `Scope: ${req.details}`,
      `Agreed Amount: ₹${amount.toLocaleString('en-IN')}`,
      `Both sides confirm scope, timeline, and direct payment terms before starting work.`,
    ].join('\n');

    const { data, error } = await supabase
      .from('agreements')
      .insert({
        request_id: req.id,
        terms_text: termsText,
        amount_rupees: amount,
        user_accepted: !isClient,
        provider_accepted: isClient,
      })
      .select('id, request_id, terms_text, amount_rupees, user_accepted, provider_accepted, locked, paid_confirmed, received_confirmed, status')
      .single();

    setBusyExtraId(null);
    if (error) {
      setActionError(error.message || 'Could not create agreement.');
      return;
    }
    setAgreementsByReq((prev) => ({ ...prev, [req.id]: data }));
  }

  async function handleUpdateAgreement(reqId, patch) {
    const current = agreementsByReq[reqId];
    if (!current) return;
    setActionError('');
    setBusyExtraId(reqId);
    const nextUser = patch.user_accepted ?? current.user_accepted;
    const nextProvider = patch.provider_accepted ?? current.provider_accepted;
    const payload = {
      ...patch,
      locked: current.locked || (nextUser && nextProvider),
    };
    const { data, error } = await supabase
      .from('agreements')
      .update(payload)
      .eq('id', current.id)
      .select('id, request_id, terms_text, amount_rupees, user_accepted, provider_accepted, locked, paid_confirmed, received_confirmed, status')
      .single();

    setBusyExtraId(null);
    if (error) {
      setActionError(error.message || 'Could not update agreement.');
      return;
    }
    setAgreementsByReq((prev) => ({ ...prev, [reqId]: data }));
  }

  async function handleReportNoShow(reqId) {
    const reason = (noShowReasonByReq[reqId] || '').trim();
    if (reason.length < 3) {
      setActionError('Please enter a short reason for the no-show report.');
      return;
    }
    setActionError('');
    setBusyExtraId(reqId);
    const { data, error } = await supabase
      .from('no_show_reports')
      .insert({ request_id: reqId, reporter_id: profile.id, reason })
      .select('request_id, reason')
      .single();
    setBusyExtraId(null);
    if (error) {
      setActionError(error.message || 'Could not submit no-show report.');
      return;
    }
    setNoShowsByReq((prev) => ({ ...prev, [reqId]: data }));
  }

  async function handleUploadDrawingPdf(reqId, file) {
    const drw = drawingsByReq[reqId];
    if (!drw || !file) return;
    if (file.type !== 'application/pdf') {
      setActionError('Please upload a PDF file only.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setActionError('PDF must be 10 MB or smaller.');
      return;
    }
    setActionError('');
    setUploadingDrawingId(reqId);
    try {
      const pdfPath = `${reqId}/drawing-${Date.now()}.pdf`;
      const { error: upErr } = await supabase.storage
        .from('buildable-drawings')
        .upload(pdfPath, file, { contentType: 'application/pdf', upsert: false });
      if (upErr) {
        setActionError(upErr.message || 'Could not upload PDF.');
        return;
      }
      const { data: updated, error: updErr } = await supabase
        .from('plan_drawings')
        .update({ pdf_path: pdfPath })
        .eq('id', drw.id)
        .select('id, request_id, house_model_json, pdf_path')
        .single();
      if (updErr) {
        setActionError(updErr.message || 'Could not save PDF link.');
        return;
      }
      setDrawingsByReq((prev) => ({ ...prev, [reqId]: updated }));
      const { data: signed } = await supabase.storage
        .from('buildable-drawings')
        .createSignedUrl(pdfPath, 3600);
      if (signed?.signedUrl) {
        setDrawingPdfUrls((prev) => ({ ...prev, [reqId]: signed.signedUrl }));
      }
    } finally {
      setUploadingDrawingId(null);
    }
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

                {!isClient && req.status === 'done' && (
                  <div className="rating-box">
                    {ratingsByRequest[req.id] ? (
                      <div className="rating-summary">
                        <span className="rating-summary-label">
                          {text.requests.ratings.ratedLabel}:{' '}
                          <strong>★ {ratingsByRequest[req.id].stars}/5</strong>
                        </span>
                        {ratingsByRequest[req.id].comment && (
                          <p className="rating-summary-comment">
                            {ratingsByRequest[req.id].comment}
                          </p>
                        )}
                      </div>
                    ) : (
                      <form
                        className="request-inline-form"
                        onSubmit={(e) => handleSubmitRating(e, req)}
                      >
                        <p className="rating-form-title">
                          {text.requests.ratings.title}
                        </p>
                        {ratingErrorByReq[req.id] && (
                          <div className="alert alert-error" role="alert">
                            {ratingErrorByReq[req.id]}
                          </div>
                        )}
                        <div
                          className="star-row"
                          role="group"
                          aria-label={text.requests.ratings.starsLabel}
                        >
                          {[1, 2, 3, 4, 5].map((value) => {
                            const selected = (ratingStars[req.id] || 0) >= value;
                            return (
                              <button
                                key={value}
                                type="button"
                                className={`star-btn ${selected ? 'is-selected' : ''}`}
                                onClick={() =>
                                  setRatingStars((prev) => ({
                                    ...prev,
                                    [req.id]: value,
                                  }))
                                }
                                disabled={ratingSendingId === req.id}
                                aria-label={`${value} stars`}
                              >
                                ★
                              </button>
                            );
                          })}
                        </div>
                        <div className="field">
                          <label htmlFor={`rating-comment-${req.id}`}>
                            {text.requests.ratings.commentLabel}
                          </label>
                          <textarea
                            id={`rating-comment-${req.id}`}
                            rows={2}
                            maxLength={300}
                            value={ratingComments[req.id] || ''}
                            onChange={(e) =>
                              setRatingComments((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            placeholder={text.requests.ratings.commentPlaceholder}
                            disabled={ratingSendingId === req.id}
                          />
                        </div>
                        <button
                          type="submit"
                          className="btn btn-primary btn-block"
                          disabled={ratingSendingId === req.id}
                        >
                          {ratingSendingId === req.id
                            ? text.requests.ratings.submittingButton
                            : text.requests.ratings.submitButton}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {drawingsByReq[req.id] && (
                  <div className="agreement-box">
                    <div className="build-option-top">
                      <strong>Buildable Drawings (Private PDF)</strong>
                      <span className="reference-pill">Private</span>
                    </div>
                    <p className="field-hint">
                      Only you, this architect, and admin can access this file.
                    </p>
                    {drawingPdfUrls[req.id] ? (
                      <a
                        href={drawingPdfUrls[req.id]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-block section-gap"
                      >
                        Download Drawing PDF
                      </a>
                    ) : (
                      <p className="field-hint">No PDF uploaded yet.</p>
                    )}
                    {isClient && (
                      <div className="field section-gap">
                        <label htmlFor={`drawing-pdf-${req.id}`}>
                          {uploadingDrawingId === req.id ? 'Uploading PDF...' : 'Upload PDF drawing (max 10 MB)'}
                        </label>
                        <input
                          id={`drawing-pdf-${req.id}`}
                          type="file"
                          accept="application/pdf"
                          disabled={uploadingDrawingId === req.id}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadDrawingPdf(req.id, f);
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}

                {(req.status === 'accepted' || req.status === 'done') && (
                  <div className="agreement-box">
                    <div className="build-option-top">
                      <strong>Digital Agreement</strong>
                      <span className="reference-pill">Demo, not legally checked</span>
                    </div>
                    {agreementsByReq[req.id] ? (
                      (() => {
                        const ag = agreementsByReq[req.id];
                        const myAccepted = isClient ? ag.provider_accepted : ag.user_accepted;
                        return (
                          <div className="agreement-body">
                            <p className="agreement-terms">{ag.terms_text}</p>
                            <div className="agreement-meta">
                              <span>User accepted: {ag.user_accepted ? 'Yes' : 'No'}</span>
                              <span>Provider accepted: {ag.provider_accepted ? 'Yes' : 'No'}</span>
                              <span>Locked: {ag.locked ? 'Yes' : 'No'}</span>
                              <span>Status: {ag.status.toUpperCase()}</span>
                              <span>Paid: {ag.paid_confirmed ? 'Confirmed' : 'Pending'}</span>
                              <span>Received: {ag.received_confirmed ? 'Confirmed' : 'Pending'}</span>
                            </div>
                            <div className="agreement-actions">
                              {!ag.locked && !myAccepted && (
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  disabled={busyExtraId === req.id}
                                  onClick={() =>
                                    handleUpdateAgreement(
                                      req.id,
                                      isClient ? { provider_accepted: true } : { user_accepted: true }
                                    )
                                  }
                                >
                                  Accept & Lock
                                </button>
                              )}
                              {!isClient && ag.locked && !ag.paid_confirmed && (
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  disabled={busyExtraId === req.id}
                                  onClick={() => handleUpdateAgreement(req.id, { paid_confirmed: true })}
                                >
                                  Mark Paid
                                </button>
                              )}
                              {isClient && ag.locked && !ag.received_confirmed && (
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  disabled={busyExtraId === req.id}
                                  onClick={() => handleUpdateAgreement(req.id, { received_confirmed: true })}
                                >
                                  Confirm Received
                                </button>
                              )}
                              {ag.status !== 'disputed' && (
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  disabled={busyExtraId === req.id}
                                  onClick={() => handleUpdateAgreement(req.id, { status: 'disputed' })}
                                >
                                  Mark Disputed
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-block section-gap"
                        disabled={busyExtraId === req.id}
                        onClick={() => handleCreateAgreement(req)}
                      >
                        Create Agreement (Template)
                      </button>
                    )}

                    <div className="noshow-box">
                      {noShowsByReq[req.id] ? (
                        <p className="field-hint">
                          No-show reported: {noShowsByReq[req.id].reason}
                        </p>
                      ) : (
                        <div className="noshow-form">
                          <input
                            type="text"
                            maxLength={300}
                            value={noShowReasonByReq[req.id] || ''}
                            onChange={(e) =>
                              setNoShowReasonByReq((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            placeholder="Report no-show reason (optional)"
                            disabled={busyExtraId === req.id}
                          />
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={busyExtraId === req.id}
                            onClick={() => handleReportNoShow(req.id)}
                          >
                            Report no-show
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { StateMessage } from '../components/StateMessage';
import { normalizeForSearch } from '../lib/normalize';
import { buildTelLink, buildWhatsAppLink } from '../lib/phone';
import { listProviderPhotos, parseVideoLink } from '../lib/photos';
import { supabase } from '../lib/supabase';
import { text } from '../text/en';

const SERVICE_OPTIONS = ['architect', 'mason', 'electrician', 'plumber'];

export function SearchPage({ userId }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialService = searchParams.get('service') || '';
  const validInitialService = SERVICE_OPTIONS.includes(initialService)
    ? initialService
    : '';

  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedService, setSelectedService] = useState(validInitialService);
  const [townQuery, setTownQuery] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);

  const [requestOpenId, setRequestOpenId] = useState(null);
  const [requestDetails, setRequestDetails] = useState('');
  const [requestSending, setRequestSending] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [requestSuccessId, setRequestSuccessId] = useState(null);
  const [zoomedPhotoUrl, setZoomedPhotoUrl] = useState('');
  const [playingVideoKey, setPlayingVideoKey] = useState('');

  // Voice-to-text request state (Groq Whisper)
  const [voiceConsent, setVoiceConsent] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    const paramService = searchParams.get('service') || '';
    if (SERVICE_OPTIONS.includes(paramService)) {
      setSelectedService(paramService);
    }
  }, [searchParams]);

  const fetchApprovedProviders = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    const { data: providerRows, error: providersError } = await supabase
      .from('providers')
      .select('id, service, town, about, approved, available, youtube_urls')
      .eq('approved', true)
      .order('town', { ascending: true });

    if (providersError) {
      setLoadError(providersError.message || text.search.loadError);
      setLoading(false);
      return;
    }

    if (!providerRows || providerRows.length === 0) {
      setProviders([]);
      setLoading(false);
      return;
    }

    // Fetch matching profiles separately so we don't depend on a PostgREST FK join name.
    const ids = providerRows.map((row) => row.id);
    const { data: profileRows, error: profilesError } = await supabase
      .from('profiles')
      .select('id, full_name, phone')
      .in('id', ids);

    if (profilesError) {
      setLoadError(profilesError.message || text.search.loadError);
      setLoading(false);
      return;
    }

    const profileMap = new Map(
      (profileRows || []).map((row) => [row.id, row])
    );

    const [photoLists, ratingsRes] = await Promise.all([
      Promise.all(providerRows.map((row) => listProviderPhotos(row.id))),
      supabase
        .from('ratings')
        .select('provider_id, stars')
        .in('provider_id', ids),
    ]);

    const ratingStats = new Map();
    for (const r of ratingsRes.data || []) {
      const prev = ratingStats.get(r.provider_id) || { sum: 0, count: 0 };
      prev.sum += Number(r.stars) || 0;
      prev.count += 1;
      ratingStats.set(r.provider_id, prev);
    }

    const merged = providerRows.map((row, index) => {
      const profile = profileMap.get(row.id);
      const stats = ratingStats.get(row.id);
      const videoItems = (Array.isArray(row.youtube_urls) ? row.youtube_urls : [])
        .map((url) => parseVideoLink(url))
        .filter(Boolean)
        .slice(0, 2);
      return {
        ...row,
        full_name: profile?.full_name || text.search.unnamedProvider,
        phone: profile?.phone || '',
        photos: photoLists[index] || [],
        videoItems,
        ratingAvg: stats ? (stats.sum / stats.count).toFixed(1) : null,
        ratingCount: stats ? stats.count : 0,
      };
    });

    setProviders(merged);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchApprovedProviders();
  }, [fetchApprovedProviders]);

  const normalizedTownQuery = normalizeForSearch(townQuery);
  const hasActiveFilters = Boolean(
    selectedService || normalizedTownQuery || availableOnly
  );

  const filteredProviders = useMemo(() => {
    return providers.filter((item) => {
      if (selectedService && item.service !== selectedService) {
        return false;
      }
      if (availableOnly && !item.available) {
        return false;
      }
      if (normalizedTownQuery) {
        const providerTown = normalizeForSearch(item.town);
        if (!providerTown.includes(normalizedTownQuery)) {
          return false;
        }
      }
      return true;
    });
  }, [providers, selectedService, normalizedTownQuery, availableOnly]);

  function openRequestForm(providerId) {
    setRequestOpenId((prev) => (prev === providerId ? null : providerId));
    setRequestDetails('');
    setVoiceError('');
    setRequestError('');
    setRequestSuccessId(null);
  }

  async function handleSendRequest(event, providerId) {
    event.preventDefault();
    setRequestError('');
    const trimmed = requestDetails.trim();
    if (!trimmed) {
      setRequestError(text.search.requestRequired);
      return;
    }

    setRequestSending(true);
    const { error } = await supabase.from('requests').insert({
      user_id: userId,
      provider_id: providerId,
      details: trimmed,
    });
    setRequestSending(false);

    if (error) {
      setRequestError(error.message || text.common.genericError);
      return;
    }

    setRequestOpenId(null);
    setRequestDetails('');
    setRequestSuccessId(providerId);
  }

  function clearFilters() {
    setSelectedService('');
    setTownQuery('');
    setAvailableOnly(false);
    if (searchParams.has('service')) {
      setSearchParams({}, { replace: true });
    }
  }

  // Fire-and-forget tap logger: never awaited so Call/WhatsApp opens instantly.
  // Also intentionally omits .select() because only admins may read contact_taps.
  function logContactTap(providerId, kind) {
    if (!userId || !providerId) return;
    supabase
      .from('contact_taps')
      .insert({
        user_id: userId,
        provider_id: providerId,
        kind,
      })
      .then(
        ({ error }) => {
          if (error) {
            console.warn('Could not log contact tap:', error.message);
          }
        },
        (err) => {
          console.warn('Could not log contact tap:', err?.message || err);
        }
      );
  }

  const countsByService = useMemo(() => {
    const counts = { all: providers.length, architect: 0, mason: 0, electrician: 0, plumber: 0 };
    for (const item of providers) {
      if (counts[item.service] !== undefined) {
        counts[item.service] += 1;
      }
    }
    return counts;
  }, [providers]);

  const countLabel =
    filteredProviders.length === 1
      ? text.search.resultCountOne
      : text.search.resultCountMany.replace(
          '{count}',
          String(filteredProviders.length)
        );

  return (
    <main className="page-shell">
      <section className="card filter-card">
        <h1 className="page-title">{text.search.title}</h1>

        <div className="form-stack">
          <div className="field">
            <label htmlFor="search-town">{text.search.townLabel}</label>
            <input
              id="search-town"
              type="text"
              value={townQuery}
              onChange={(e) => setTownQuery(e.target.value)}
              placeholder={text.search.townPlaceholder}
            />
          </div>

          <div className="service-tabs" role="tablist" aria-label={text.search.serviceLabel}>
            <button
              type="button"
              role="tab"
              aria-selected={selectedService === ''}
              className={`service-tab ${selectedService === '' ? 'is-active' : ''}`}
              onClick={() => setSelectedService('')}
            >
              <span>{text.search.allServices}</span>
              <span className="tab-count">{countsByService.all}</span>
            </button>
            {SERVICE_OPTIONS.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selectedService === key}
                className={`service-tab ${selectedService === key ? 'is-active' : ''}`}
                onClick={() => setSelectedService(key)}
              >
                <span>{text.services[key]}</span>
                <span className="tab-count">{countsByService[key]}</span>
              </button>
            ))}
          </div>

          <label className="toggle-row">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
            />
            <span className="toggle-copy">
              <span className="toggle-title">
                {text.search.availableOnlyLabel}
              </span>
            </span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={clearFilters}
            >
              {text.search.clearFilters}
            </button>
          )}
        </div>
      </section>

      {loading ? (
        <StateMessage kind="loading" message={text.search.loading} />
      ) : loadError ? (
        <StateMessage
          kind="error"
          title={text.search.loadError}
          message={loadError}
          actionLabel={text.common.retry}
          onAction={fetchApprovedProviders}
        />
      ) : providers.length === 0 ? (
        <StateMessage
          kind="empty"
          title={text.search.emptyAllTitle}
          message={text.search.emptyAllBody}
        />
      ) : filteredProviders.length === 0 ? (
        <StateMessage
          kind="empty"
          title={text.search.emptyFilteredTitle}
          message={text.search.emptyFilteredBody}
          actionLabel={text.search.clearFilters}
          onAction={clearFilters}
        />
      ) : (
        <>
          <p className="results-count" role="status">
            {countLabel}
          </p>
          <div className="provider-list">
            {filteredProviders.map((provider) => (
              <article key={provider.id} className="card provider-card">
                <div className="provider-card-header">
                  <h2 className="provider-name">{provider.full_name}</h2>
                  <div className="provider-badges">
                    {provider.available && (
                      <span className="status-badge status-approved">
                        {text.search.availableBadge}
                      </span>
                    )}
                    <span className="service-badge">
                      {text.services[provider.service] || provider.service}
                    </span>
                  </div>
                </div>
                <p className="provider-town">{provider.town}</p>
                <p className="provider-rating">
                  {provider.ratingCount > 0
                    ? `★ ${provider.ratingAvg} (${provider.ratingCount})`
                    : text.search.noRatings}
                </p>
                {provider.about && (
                  <p className="provider-about">{provider.about}</p>
                )}
                {provider.photos && provider.photos.length > 0 && (
                  <div className="photo-strip" aria-label="Work photos">
                    {provider.photos.map((photo) => (
                      <button
                        key={photo.path}
                        type="button"
                        className="photo-strip-btn"
                        onClick={() => setZoomedPhotoUrl(photo.url)}
                        aria-label={`View ${provider.full_name} work photo`}
                      >
                        <img
                          src={photo.url}
                          alt={`${provider.full_name} work`}
                          className="photo-strip-img"
                          loading="lazy"
                        />
                      </button>
                    ))}
                  </div>
                )}
                {provider.videoItems && provider.videoItems.length > 0 && (
                  <div className="video-strip" aria-label="Video work tours">
                    {provider.videoItems.map((video) => {
                      const key = `${provider.id}-${video.type}-${video.id}`;
                      const isPlaying = playingVideoKey === key;
                      return (
                        <div key={key} className="yt-card">
                          {isPlaying ? (
                            <iframe
                              src={video.embedUrl}
                              title={`${provider.full_name} work tour`}
                              className="yt-iframe"
                              allow="autoplay; encrypted-media; picture-in-picture"
                              allowFullScreen
                            />
                          ) : (
                            <button
                              type="button"
                              className="yt-thumb-btn"
                              onClick={() => setPlayingVideoKey(key)}
                              aria-label={`Play ${provider.full_name} video tour`}
                            >
                              {video.thumbnailUrl ? (
                                <img
                                  src={video.thumbnailUrl}
                                  alt={`${provider.full_name} video thumbnail`}
                                  className="yt-thumb-img"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="yt-thumb-img drive-placeholder" />
                              )}
                              <span className="yt-play-badge" aria-hidden="true">
                                ▶ Play {video.type === 'drive' ? 'Drive video' : 'video'}
                              </span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {provider.phone ? (
                  <div className="contact-actions">
                    <a
                      className="btn btn-call"
                      href={buildTelLink(provider.phone)}
                      onClick={() => logContactTap(provider.id, 'call')}
                    >
                      {text.search.callButton}
                    </a>
                    <a
                      className="btn btn-whatsapp"
                      href={buildWhatsAppLink(provider.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => logContactTap(provider.id, 'whatsapp')}
                    >
                      {text.search.whatsappButton}
                    </a>
                  </div>
                ) : (
                  <p className="field-hint">{text.search.noPhone}</p>
                )}

                <button
                  type="button"
                  className="btn btn-secondary btn-block request-toggle-btn"
                  onClick={() => openRequestForm(provider.id)}
                >
                  {text.search.requestButton}
                </button>

                {requestSuccessId === provider.id && (
                  <div className="alert alert-success request-feedback" role="status">
                    {text.search.requestSent}
                  </div>
                )}

                {requestOpenId === provider.id && (
                  <form
                    className="request-inline-form"
                    onSubmit={(e) => handleSendRequest(e, provider.id)}
                  >
                    {requestError && (
                      <div className="alert alert-error" role="alert">
                        {requestError}
                      </div>
                    )}
                    <textarea
                      rows={3}
                      value={requestDetails}
                      onChange={(e) => setRequestDetails(e.target.value)}
                      placeholder={text.search.requestPlaceholder}
                      disabled={requestSending}
                    />
                    <label className="toggle-row">
                      <input
                        type="checkbox"
                        checked={voiceConsent}
                        onChange={(e) => setVoiceConsent(e.target.checked)}
                        disabled={recording || transcribing}
                      />
                      <span className="toggle-copy">
                        <span className="toggle-hint">
                          Consent: audio goes to Groq for speech-to-text. Audio is not stored. Edit text before sending.
                        </span>
                      </span>
                    </label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-block"
                      disabled={requestSending || transcribing}
                      onClick={async () => {
                        setVoiceError('');
                        if (recording && recorderRef.current) {
                          recorderRef.current.stop();
                          setRecording(false);
                          return;
                        }
                        if (!voiceConsent) {
                          setVoiceError('Please tick consent before recording.');
                          return;
                        }
                        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
                          setVoiceError('Voice recording is not supported in this browser.');
                          return;
                        }
                        try {
                          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                          const recorder = new MediaRecorder(stream);
                          chunksRef.current = [];
                          recorder.ondataavailable = (ev) => {
                            if (ev.data.size > 0) chunksRef.current.push(ev.data);
                          };
                          recorder.onstop = async () => {
                            stream.getTracks().forEach((t) => t.stop());
                            const mimeType = recorder.mimeType || 'audio/webm';
                            const blob = new Blob(chunksRef.current, { type: mimeType });
                            setTranscribing(true);
                            try {
                              const audioBase64 = await new Promise((resolve, reject) => {
                                const reader = new FileReader();
                                reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
                                reader.onerror = () => reject(new Error('Could not read audio.'));
                                reader.readAsDataURL(blob);
                              });
                              const { data, error } = await supabase.functions.invoke('transcribe-voice', {
                                body: { audioBase64, mimeType },
                              });
                              if (error || data?.error) {
                                setVoiceError(data?.error || error?.message || 'Could not transcribe audio.');
                              } else if (data?.text) {
                                setRequestDetails((prev) => (prev ? `${prev} ${data.text}` : data.text));
                              }
                            } catch (err) {
                              setVoiceError(err?.message || 'Could not transcribe audio.');
                            } finally {
                              setTranscribing(false);
                            }
                          };
                          recorderRef.current = recorder;
                          recorder.start();
                          setRecording(true);
                        } catch {
                          setVoiceError('Microphone access denied. You can type your request instead.');
                        }
                      }}
                    >
                      {transcribing
                        ? 'Transcribing...'
                        : recording
                          ? 'Stop recording'
                          : 'Record voice request'}
                    </button>
                    {voiceError && (
                      <div className="alert alert-error" role="alert">
                        {voiceError}
                      </div>
                    )}
                    <p className="field-hint">{text.search.requestShareNotice}</p>
                    <button
                      type="submit"
                      className="btn btn-primary btn-block"
                      disabled={requestSending}
                    >
                      {requestSending
                        ? text.search.requestSubmitting
                        : text.search.requestSubmit}
                    </button>
                  </form>
                )}
              </article>
            ))}
          </div>
        </>
      )}
      {zoomedPhotoUrl && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Work photo preview"
          onClick={() => setZoomedPhotoUrl('')}
        >
          <div
            className="lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="lightbox-close"
              onClick={() => setZoomedPhotoUrl('')}
              aria-label="Close photo"
            >
              ×
            </button>
            <img
              src={zoomedPhotoUrl}
              alt="Work photo zoomed"
              className="lightbox-img"
            />
          </div>
        </div>
      )}
    </main>
  );
}

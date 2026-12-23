import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { compressImageUnder1MB } from '../lib/photos';
import { supabase } from '../lib/supabase';

const HAZARD_REGEX = /\b(gas|sparks?|burning\s+smell|collapse)\b/i;

export function FixPage() {
  const navigate = useNavigate();
  const { t: text } = useLanguage();
  const [snapFile, setSnapFile] = useState(null);
  const [snapNote, setSnapNote] = useState('');
  const [snapConsent, setSnapConsent] = useState(false);
  const [snapLoading, setSnapLoading] = useState(false);
  const [snapError, setSnapError] = useState('');
  const [snapResult, setSnapResult] = useState(null);
  const [snapSelectedService, setSnapSelectedService] = useState('plumber');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const hasSafetyHazard = HAZARD_REGEX.test(snapNote);

  function stopCamera() {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  useEffect(() => () => stopCamera(), []);

  async function handleOpenCamera() {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(text.fix.cameraUnsupported);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError(text.fix.cameraDenied);
    }
  }

  function handleCapturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], `snap-${Date.now()}.jpg`, {
            type: 'image/jpeg',
          });
          setSnapFile(file);
        }
        stopCamera();
      },
      'image/jpeg',
      0.9
    );
  }

  async function handleSnapFind(event) {
    event.preventDefault();
    setSnapError('');
    setSnapResult(null);

    if (!snapFile) {
      setSnapError(text.fix.photoRequired);
      return;
    }
    if (!snapConsent) {
      setSnapError(text.fix.consentRequired);
      return;
    }

    setSnapLoading(true);
    try {
      const { blob, mimeType } = await compressImageUnder1MB(snapFile);
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          resolve(res.split(',')[1] || '');
        };
        reader.onerror = () => reject(new Error(text.fix.readError));
        reader.readAsDataURL(blob);
      });

      const { data, error } = await supabase.functions.invoke('snap-find', {
        body: { imageBase64: base64, mimeType, note: snapNote.trim() },
      });

      if (error) {
        let message = error.message || text.fix.analyzeError;
        if (error.context && typeof error.context.json === 'function') {
          try {
            const errBody = await error.context.json();
            if (errBody?.error) message = errBody.error;
          } catch {
            // ignore
          }
        }
        setSnapError(message);
        return;
      }

      if (data?.error) {
        setSnapError(data.error);
        return;
      }

      setSnapResult(data);
      if (data?.service && data.service !== 'unsure') {
        setSnapSelectedService(data.service);
      }
    } catch (err) {
      if (err?.message === 'INVALID_TYPE') {
        setSnapError(text.fix.invalidType);
      } else if (err?.message === 'COMPRESS_FAILED') {
        setSnapError(text.fix.compressFailed);
      } else {
        setSnapError(err?.message || text.fix.analyzeError);
      }
    } finally {
      setSnapLoading(false);
    }
  }

  return (
    <main className="page-shell home-shell">
      <section className="home-intro">
        <h1 className="home-title">{text.fix.title}</h1>
        <p className="home-subtitle">{text.fix.subtitle}</p>
      </section>

      <section className="card" aria-labelledby="snap-find-heading">
        <h2 id="snap-find-heading" className="section-title">
          {text.fix.snapTitle}
        </h2>
        <p className="field-hint">{text.fix.snapHint}</p>

        {hasSafetyHazard && (
          <div className="alert alert-error" role="alert">
            {text.fix.safetyWarning}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSnapFind}>
          <div className="field">
            <label htmlFor="snap-photo">{text.fix.photoLabel}</label>
            <input
              id="snap-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={(e) => setSnapFile(e.target.files?.[0] || null)}
              disabled={snapLoading}
            />
            {snapFile && (
              <span className="field-hint">
                {text.fix.selectedPrefix} {snapFile.name}
              </span>
            )}
          </div>

          {!cameraOpen ? (
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={handleOpenCamera}
              disabled={snapLoading}
            >
              {text.fix.cameraButton}
            </button>
          ) : (
            <div className="camera-box">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="camera-preview"
              />
              <div className="camera-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCapturePhoto}
                >
                  {text.fix.captureButton}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={stopCamera}
                >
                  {text.fix.cancelCamera}
                </button>
              </div>
            </div>
          )}

          {cameraError && (
            <div className="alert alert-error" role="alert">
              {cameraError}
            </div>
          )}

          <div className="field">
            <label htmlFor="snap-note">{text.fix.noteLabel}</label>
            <input
              id="snap-note"
              type="text"
              maxLength={300}
              value={snapNote}
              onChange={(e) => setSnapNote(e.target.value)}
              placeholder={text.fix.notePlaceholder}
              disabled={snapLoading}
            />
          </div>

          <label className="toggle-row">
            <input
              type="checkbox"
              checked={snapConsent}
              onChange={(e) => setSnapConsent(e.target.checked)}
              disabled={snapLoading}
            />
            <span className="toggle-copy">
              <span className="toggle-hint">{text.fix.consentText}</span>
            </span>
          </label>

          {snapError && (
            <div className="alert alert-error" role="alert">
              <p>{snapError}</p>
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={snapLoading}
              >
                {text.common.retry}
              </button>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={snapLoading}
          >
            {snapLoading ? text.fix.analyzingButton : text.fix.analyzeButton}
          </button>
        </form>

        {snapResult && (
          <div className="ai-result-box section-gap" role="status">
            <span className="ai-badge">{text.design.aiBadge}</span>
            {snapResult.urgent && (
              <p className="alert alert-error">{text.fix.urgentNotice}</p>
            )}
            <p className="ai-result-text">
              <strong>{text.fix.suggestedPrefix}</strong> {snapResult.service} —{' '}
              {snapResult.reason}
            </p>
            <div className="field section-gap">
              <label htmlFor="snap-confirm-service">
                {text.fix.confirmServiceLabel}
              </label>
              <select
                id="snap-confirm-service"
                value={snapSelectedService}
                onChange={(e) => setSnapSelectedService(e.target.value)}
              >
                <option value="plumber">{text.services.plumber}</option>
                <option value="electrician">{text.services.electrician}</option>
                <option value="mason">{text.services.mason}</option>
                <option value="architect">{text.services.architect}</option>
              </select>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => navigate(`/search?service=${snapSelectedService}`)}
            >
              {text.fix.findProvidersButton}
            </button>
          </div>
        )}
      </section>

      <section className="card section-gap" aria-labelledby="manual-fix-heading">
        <h2 id="manual-fix-heading" className="section-title">
          {text.fix.manualTitle}
        </h2>
        <p className="field-hint">{text.fix.manualHint}</p>
        <div className="manual-service-grid">
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => navigate('/search?service=plumber')}
          >
            {text.services.plumber}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => navigate('/search?service=electrician')}
          >
            {text.services.electrician}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => navigate('/search?service=mason')}
          >
            {text.services.mason}
          </button>
        </div>
      </section>
    </main>
  );
}

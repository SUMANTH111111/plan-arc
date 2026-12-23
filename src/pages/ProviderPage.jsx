import { useCallback, useEffect, useRef, useState } from 'react';
import { StateMessage } from '../components/StateMessage';
import { collapseSpaces } from '../lib/normalize';
import {
  buildPhotoPath,
  compressImageUnder1MB,
  extractYouTubeId,
  listProviderPhotos,
  MAX_WORK_PHOTOS,
  WORK_PHOTOS_BUCKET,
} from '../lib/photos';
import { supabase } from '../lib/supabase';
import { text } from '../text/en';

const SERVICE_OPTIONS = ['architect', 'mason', 'electrician', 'plumber'];

export function ProviderPage({ profile }) {
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [service, setService] = useState('');
  const [town, setTown] = useState('');
  const [about, setAbout] = useState('');
  const [available, setAvailable] = useState(false);
  const [youtubeUrl1, setYoutubeUrl1] = useState('');
  const [youtubeUrl2, setYoutubeUrl2] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [photos, setPhotos] = useState([]);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [deletingPhotoPath, setDeletingPhotoPath] = useState('');
  const [photoError, setPhotoError] = useState('');
  const fileInputRef = useRef(null);

  const fetchProvider = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    const { data, error } = await supabase
      .from('providers')
      .select('id, service, town, about, approved, available, youtube_urls')
      .eq('id', profile.id)
      .maybeSingle();

    if (error) {
      setLoadError(error.message || text.provider.loadError);
      setLoading(false);
      return;
    }

    if (data) {
      setProvider(data);
      setService(data.service || '');
      setTown(data.town || '');
      setAbout(data.about || '');
      setAvailable(Boolean(data.available));
      const urls = Array.isArray(data.youtube_urls) ? data.youtube_urls : [];
      setYoutubeUrl1(urls[0] || '');
      setYoutubeUrl2(urls[1] || '');
    } else {
      setProvider(null);
      setService('');
      setTown('');
      setAbout('');
      setAvailable(false);
      setYoutubeUrl1('');
      setYoutubeUrl2('');
    }
    setLoading(false);
  }, [profile.id]);

  useEffect(() => {
    fetchProvider();
  }, [fetchProvider]);

  const fetchPhotos = useCallback(async () => {
    const photoItems = await listProviderPhotos(profile.id);
    setPhotos(photoItems);
  }, [profile.id]);

  useEffect(() => {
    fetchPhotos();
  }, [fetchPhotos]);

  async function handlePhotoUpload(event) {
    const file = event.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (!file) return;

    setPhotoError('');
    if (photos.length >= MAX_WORK_PHOTOS) {
      setPhotoError(text.provider.photos.limitReached);
      return;
    }

    setPhotoUploading(true);
    try {
      const { blob, mimeType } = await compressImageUnder1MB(file);
      const path = buildPhotoPath(profile.id, mimeType);
      const { error } = await supabase.storage
        .from(WORK_PHOTOS_BUCKET)
        .upload(path, blob, { contentType: mimeType, upsert: false });

      if (error) {
        setPhotoError(error.message || text.provider.photos.uploadError);
        return;
      }

      await fetchPhotos();
    } catch (err) {
      if (err?.message === 'INVALID_TYPE') {
        setPhotoError(text.provider.photos.invalidType);
      } else if (err?.message === 'COMPRESS_FAILED') {
        setPhotoError(text.provider.photos.compressFailed);
      } else {
        setPhotoError(err?.message || text.provider.photos.uploadError);
      }
    } finally {
      setPhotoUploading(false);
    }
  }

  async function handlePhotoDelete(path) {
    setPhotoError('');
    setDeletingPhotoPath(path);
    try {
      const { error } = await supabase.storage
        .from(WORK_PHOTOS_BUCKET)
        .remove([path]);

      if (error) {
        setPhotoError(error.message || text.provider.photos.deleteError);
        return;
      }

      setPhotos((prev) => prev.filter((item) => item.path !== path));
    } finally {
      setDeletingPhotoPath('');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const cleanTown = collapseSpaces(town);
    const cleanAbout = about.trim();

    if (!SERVICE_OPTIONS.includes(service)) {
      setFormError(text.provider.validation.serviceRequired);
      return;
    }
    if (!cleanTown) {
      setFormError(text.provider.validation.townRequired);
      return;
    }

    const rawUrls = [youtubeUrl1.trim(), youtubeUrl2.trim()].filter(Boolean);
    const normalizedUrls = [];
    for (const raw of rawUrls) {
      const id = extractYouTubeId(raw);
      if (!id) {
        setFormError(text.provider.videos.invalidUrl);
        return;
      }
      normalizedUrls.push(`https://www.youtube.com/watch?v=${id}`);
    }

    setSaving(true);
    try {
      // Never send `approved` from the client — only admin controls approval in DB.
      const payload = {
        service,
        town: cleanTown,
        about: cleanAbout,
        available,
        youtube_urls: normalizedUrls,
      };

      const query = provider
        ? supabase.from('providers').update(payload).eq('id', profile.id)
        : supabase.from('providers').insert({ id: profile.id, ...payload });

      const { data, error } = await query
        .select('id, service, town, about, approved, available, youtube_urls')
        .single();

      if (error) {
        setFormError(error.message || text.common.genericError);
        return;
      }

      setProvider(data);
      setService(data.service || '');
      setTown(data.town || '');
      setAbout(data.about || '');
      setAvailable(Boolean(data.available));
      setSuccessMessage(text.provider.savedMessage);
    } catch (err) {
      setFormError(err?.message || text.common.genericError);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="page-shell">
        <StateMessage kind="loading" message={text.provider.loading} />
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="page-shell">
        <StateMessage
          kind="error"
          title={text.provider.loadError}
          message={loadError}
          actionLabel={text.common.retry}
          onAction={fetchProvider}
        />
      </main>
    );
  }

  const isApproved = Boolean(provider?.approved);

  return (
    <main className="page-shell">
      <section className="card">
        <div className="page-header-row">
          <h1 className="page-title">{text.provider.title}</h1>
          {provider && (
            <span
              className={`status-badge ${isApproved ? 'status-approved' : 'status-pending'}`}
            >
              {isApproved
                ? text.provider.statusApproved
                : text.provider.statusPending}
            </span>
          )}
        </div>

        {provider ? (
          <p
            className={`status-note ${isApproved ? 'is-approved' : 'is-pending'}`}
            role="status"
          >
            {isApproved
              ? text.provider.statusApprovedHint
              : text.provider.statusPendingHint}
          </p>
        ) : (
          <div className="alert alert-info" role="status">
            {text.provider.emptyNotice}
          </div>
        )}

        <div className="contact-summary">
          <span className="contact-summary-label">
            {text.provider.contactInfoNote}
          </span>
          <span className="contact-summary-value">
            {profile.full_name} · +91 {profile.phone}
          </span>
        </div>

        {successMessage && (
          <div className="alert alert-success" role="status">
            {successMessage}
          </div>
        )}

        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="provider-service">{text.provider.serviceLabel}</label>
            <select
              id="provider-service"
              value={service}
              onChange={(e) => setService(e.target.value)}
              disabled={saving}
            >
              <option value="">{text.provider.servicePlaceholder}</option>
              {SERVICE_OPTIONS.map((key) => (
                <option key={key} value={key}>
                  {text.services[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="provider-town">{text.provider.townLabel}</label>
            <input
              id="provider-town"
              type="text"
              value={town}
              onChange={(e) => setTown(e.target.value)}
              placeholder={text.provider.townPlaceholder}
              disabled={saving}
            />
          </div>

          <div className="field">
            <label htmlFor="provider-about">{text.provider.aboutLabel}</label>
            <textarea
              id="provider-about"
              rows={4}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder={text.provider.aboutPlaceholder}
              disabled={saving}
            />
          </div>

          <label className="toggle-row">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
              disabled={saving}
            />
            <span className="toggle-copy">
              <span className="toggle-title">{text.provider.availableLabel}</span>
              <span className="toggle-hint">{text.provider.availableHint}</span>
            </span>
          </label>

          <div className="field">
            <label htmlFor="provider-yt-1">{text.provider.videos.link1Label}</label>
            <input
              id="provider-yt-1"
              type="url"
              value={youtubeUrl1}
              onChange={(e) => setYoutubeUrl1(e.target.value)}
              placeholder={text.provider.videos.placeholder}
              disabled={saving}
            />
          </div>

          <div className="field">
            <label htmlFor="provider-yt-2">{text.provider.videos.link2Label}</label>
            <input
              id="provider-yt-2"
              type="url"
              value={youtubeUrl2}
              onChange={(e) => setYoutubeUrl2(e.target.value)}
              placeholder={text.provider.videos.placeholder}
              disabled={saving}
            />
            <span className="field-hint">{text.provider.videos.hint}</span>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={saving}
          >
            {saving
              ? text.provider.savingButton
              : provider
                ? text.provider.saveButton
                : text.provider.createButton}
          </button>
        </form>
      </section>

      <section className="card section-gap">
        <div className="page-header-row">
          <h2 className="section-title">{text.provider.photos.title}</h2>
          <span className="field-hint">
            {photos.length}/{MAX_WORK_PHOTOS}
          </span>
        </div>

        <p className="field-hint">{text.provider.photos.publicNotice}</p>
        <p className="field-hint">
          {text.provider.photos.countHint.replace('{count}', String(photos.length))}
        </p>

        {photoError && (
          <div className="alert alert-error" role="alert">
            {photoError}
          </div>
        )}

        <div className="photo-upload-row">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotoUpload}
            disabled={photoUploading || photos.length >= MAX_WORK_PHOTOS}
            className="visually-hidden"
            id="work-photo-input"
          />
          <label
            htmlFor="work-photo-input"
            className={`btn btn-secondary btn-block ${
              photoUploading || photos.length >= MAX_WORK_PHOTOS ? 'is-disabled' : ''
            }`}
          >
            {photoUploading
              ? text.provider.photos.uploadingButton
              : text.provider.photos.uploadButton}
          </label>
        </div>

        {photos.length === 0 ? (
          <p className="field-hint">{text.provider.photos.empty}</p>
        ) : (
          <div className="photo-grid">
            {photos.map((photo) => (
              <div key={photo.path} className="photo-card-item">
                <img
                  src={photo.url}
                  alt="Work sample"
                  className="photo-thumb"
                  loading="lazy"
                />
                <button
                  type="button"
                  className="btn btn-secondary photo-delete-btn"
                  disabled={deletingPhotoPath === photo.path}
                  onClick={() => handlePhotoDelete(photo.path)}
                >
                  {deletingPhotoPath === photo.path
                    ? text.provider.photos.deletingButton
                    : text.provider.photos.deleteButton}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

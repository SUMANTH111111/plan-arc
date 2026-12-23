import { useCallback, useEffect, useRef, useState } from 'react';
import { StateMessage } from '../components/StateMessage';
import { collapseSpaces } from '../lib/normalize';
import {
  ALLOWED_VIDEO_TYPES,
  buildPhotoPath,
  buildVideoPath,
  compressImageUnder1MB,
  listProviderPhotos,
  listProviderVideos,
  MAX_VIDEO_BYTES,
  MAX_WORK_PHOTOS,
  MAX_WORK_VIDEOS,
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

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [photos, setPhotos] = useState([]);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [deletingPhotoPath, setDeletingPhotoPath] = useState('');
  const [photoError, setPhotoError] = useState('');
  const fileInputRef = useRef(null);

  const [videos, setVideos] = useState([]);
  const [videoUploading, setVideoUploading] = useState(false);
  const [deletingVideoPath, setDeletingVideoPath] = useState('');
  const [videoError, setVideoError] = useState('');
  const videoInputRef = useRef(null);

  const fetchProvider = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    const { data, error } = await supabase
      .from('providers')
      .select('id, service, town, about, approved, available')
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
    } else {
      setProvider(null);
      setService('');
      setTown('');
      setAbout('');
      setAvailable(false);
    }
    setLoading(false);
  }, [profile.id]);

  useEffect(() => {
    fetchProvider();
  }, [fetchProvider]);

  const fetchPhotos = useCallback(async () => {
    const [photoItems, videoItems] = await Promise.all([
      listProviderPhotos(profile.id),
      listProviderVideos(profile.id),
    ]);
    setPhotos(photoItems);
    setVideos(videoItems);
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

  async function handleVideoUpload(event) {
    const file = event.target.files?.[0];
    if (videoInputRef.current) {
      videoInputRef.current.value = '';
    }
    if (!file) return;

    setVideoError('');
    if (videos.length >= MAX_WORK_VIDEOS) {
      setVideoError(text.provider.videos.limitReached);
      return;
    }
    if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
      setVideoError(text.provider.videos.invalidType);
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setVideoError(text.provider.videos.tooLarge);
      return;
    }

    setVideoUploading(true);
    try {
      const path = buildVideoPath(profile.id, file.type);
      const { error } = await supabase.storage
        .from(WORK_PHOTOS_BUCKET)
        .upload(path, file, { contentType: file.type, upsert: false });

      if (error) {
        setVideoError(error.message || text.provider.videos.uploadError);
        return;
      }

      await fetchPhotos();
    } catch (err) {
      setVideoError(err?.message || text.provider.videos.uploadError);
    } finally {
      setVideoUploading(false);
    }
  }

  async function handleVideoDelete(path) {
    setVideoError('');
    setDeletingVideoPath(path);
    try {
      const { error } = await supabase.storage
        .from(WORK_PHOTOS_BUCKET)
        .remove([path]);

      if (error) {
        setVideoError(error.message || text.provider.videos.deleteError);
        return;
      }

      setVideos((prev) => prev.filter((item) => item.path !== path));
    } finally {
      setDeletingVideoPath('');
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

    setSaving(true);
    try {
      // Never send `approved` from the client — only admin controls approval in DB.
      const payload = {
        service,
        town: cleanTown,
        about: cleanAbout,
        available,
      };

      const query = provider
        ? supabase.from('providers').update(payload).eq('id', profile.id)
        : supabase.from('providers').insert({ id: profile.id, ...payload });

      const { data, error } = await query
        .select('id, service, town, about, approved, available')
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

      <section className="card section-gap">
        <div className="page-header-row">
          <h2 className="section-title">{text.provider.videos.title}</h2>
          <span className="field-hint">
            {videos.length}/{MAX_WORK_VIDEOS}
          </span>
        </div>

        <p className="field-hint">{text.provider.videos.publicNotice}</p>
        <p className="field-hint">
          {text.provider.videos.countHint.replace('{count}', String(videos.length))}
        </p>

        {videoError && (
          <div className="alert alert-error" role="alert">
            {videoError}
          </div>
        )}

        <div className="photo-upload-row">
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={handleVideoUpload}
            disabled={videoUploading || videos.length >= MAX_WORK_VIDEOS}
            className="visually-hidden"
            id="work-video-input"
          />
          <label
            htmlFor="work-video-input"
            className={`btn btn-secondary btn-block ${
              videoUploading || videos.length >= MAX_WORK_VIDEOS ? 'is-disabled' : ''
            }`}
          >
            {videoUploading
              ? text.provider.videos.uploadingButton
              : text.provider.videos.uploadButton}
          </label>
        </div>

        {videos.length === 0 ? (
          <p className="field-hint">{text.provider.videos.empty}</p>
        ) : (
          <div className="video-list">
            {videos.map((video) => (
              <div key={video.path} className="video-card-item">
                <video
                  src={video.url}
                  controls
                  preload="metadata"
                  className="video-player"
                />
                <button
                  type="button"
                  className="btn btn-secondary photo-delete-btn"
                  disabled={deletingVideoPath === video.path}
                  onClick={() => handleVideoDelete(video.path)}
                >
                  {deletingVideoPath === video.path
                    ? text.provider.videos.deletingButton
                    : text.provider.videos.deleteButton}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

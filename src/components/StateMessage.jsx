import { text } from '../text/en';

export function StateMessage({
  kind = 'loading',
  title,
  message,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}) {
  const defaultMessage = kind === 'loading' ? text.common.loading : '';

  return (
    <div className={`state-box state-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {kind === 'loading' && <div className="spinner" aria-hidden="true" />}
      {title && <h2 className="state-title">{title}</h2>}
      <p className="state-message">{message || defaultMessage}</p>
      {(onAction || onSecondary) && (
        <div className="state-actions">
          {onAction && (
            <button type="button" className="btn btn-primary" onClick={onAction}>
              {actionLabel || text.common.retry}
            </button>
          )}
          {onSecondary && (
            <button type="button" className="btn btn-secondary" onClick={onSecondary}>
              {secondaryLabel || text.common.logout}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

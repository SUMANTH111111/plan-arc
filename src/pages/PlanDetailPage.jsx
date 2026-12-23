import { useNavigate, useParams } from 'react-router-dom';
import { StateMessage } from '../components/StateMessage';
import { SAMPLE_PLANS } from '../data/plans';
import { text } from '../text/en';

export function PlanDetailPage() {
  const { planId } = useParams();
  const navigate = useNavigate();

  const plan = SAMPLE_PLANS.find((item) => item.id === planId);

  if (!plan) {
    return (
      <main className="page-shell home-shell">
        <StateMessage
          kind="empty"
          title={text.planDetail.notFoundTitle}
          message={text.planDetail.notFoundBody}
          actionLabel={text.planDetail.backToHome}
          onAction={() => navigate('/')}
        />
      </main>
    );
  }

  return (
    <main className="page-shell home-shell">
      <section className="card">
        <img
          src={plan.image}
          alt={plan.title}
          className="plan-detail-image"
        />
        <div className="page-header-row">
          <span className="reference-pill">Reference idea</span>
          <span className="plan-facing">{plan.facing} · {plan.style}</span>
        </div>

        <h1 className="page-title">{plan.title}</h1>
        <p className="plan-card-meta">
          {plan.plotSize} ({plan.areaSqFt}) · {plan.bedrooms} · {plan.floors}
        </p>
        <p className="body-text">{plan.summary}</p>
        {plan.source && (
          <p className="field-hint">
            Photo source:{' '}
            <a href={plan.sourceUrl} target="_blank" rel="noopener noreferrer">
              {plan.source}
            </a>
          </p>
        )}

        <div className="plan-rooms-box">
          <h2 className="plan-rooms-heading">{text.planDetail.roomsHeading}</h2>
          <ul className="plan-rooms-list">
            {plan.rooms.map((room) => (
              <li key={room}>{room}</li>
            ))}
          </ul>
        </div>

        <div className="alert alert-info" role="note">
          {text.planDetail.disclaimer}
        </div>

        <div className="state-actions">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => navigate('/search?service=architect')}
          >
            {text.planDetail.talkToArchitect}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => navigate('/')}
          >
            {text.planDetail.backToHome}
          </button>
        </div>
      </section>
    </main>
  );
}

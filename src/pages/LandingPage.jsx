import { useNavigate } from 'react-router-dom';
import { SAMPLE_PLANS } from '../data/plans';
import { text } from '../text/en';

export function LandingPage() {
  const navigate = useNavigate();

  function handlePlanClick(planId) {
    navigate(`/login?next=${encodeURIComponent(`/plans/${planId}`)}`);
  }

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-block">
            <span className="brand-name">{text.appName}</span>
          </div>
          <div className="landing-header-actions">
            <button
              type="button"
              className="btn-header-logout"
              onClick={() => navigate('/login')}
            >
              {text.landing.loginCta}
            </button>
            <button
              type="button"
              className="btn-header-signup"
              onClick={() => navigate('/signup')}
            >
              {text.landing.signupCta}
            </button>
          </div>
        </div>
      </header>

      <main className="page-shell">
        <section className="landing-hero">
          <h1 className="home-title">{text.landing.heroTitle}</h1>
          <p className="home-subtitle">{text.landing.heroSubtitle}</p>
        </section>

        <section aria-label={text.landing.plansHeading}>
          <div className="plans-section-head">
            <h2 className="card-title">{text.landing.plansHeading}</h2>
            <p className="field-hint">{text.landing.plansSubheading}</p>
          </div>

          <div className="plans-grid">
            {SAMPLE_PLANS.map((plan) => (
              <button
                key={plan.id}
                type="button"
                className="card plan-card"
                onClick={() => handlePlanClick(plan.id)}
              >
                <div className="plan-card-top">
                  <span className="service-badge">{plan.plotSize}</span>
                  <span className="plan-facing">{plan.facing}</span>
                </div>
                <h3 className="plan-card-title">{plan.title}</h3>
                <p className="plan-card-meta">
                  {plan.areaSqFt} · {plan.bedrooms} · {plan.floors}
                </p>
                <p className="plan-card-summary">{plan.summary}</p>
                <span className="plan-card-cta">{text.landing.viewPlanCta} →</span>
              </button>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}

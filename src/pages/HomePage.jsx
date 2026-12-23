import { useNavigate } from 'react-router-dom';
import { DotHouseHero } from '../components/DotHouseHero';
import { useLanguage } from '../context/LanguageContext';

export function HomePage() {
  const navigate = useNavigate();
  const { t } = useLanguage();

  return (
    <main className="page-shell home-shell">
      <section className="home-intro home-hero-block">
        <DotHouseHero compact />
        <h1 className="hero-display-title">{t.home.title}</h1>
        <p className="home-subtitle">{t.home.subtitle}</p>
      </section>

      <section className="home-choice-grid" aria-label={t.home.title}>
        <button
          type="button"
          className="home-choice-card"
          onClick={() => navigate('/design')}
        >
          <span className="home-choice-title">{t.home.designCardTitle}</span>
          <span className="home-choice-subtitle">
            {t.home.designCardSubtitle}
          </span>
        </button>

        <button
          type="button"
          className="home-choice-card"
          onClick={() => navigate('/fix')}
        >
          <span className="home-choice-title">{t.home.fixCardTitle}</span>
          <span className="home-choice-subtitle">
            {t.home.fixCardSubtitle}
          </span>
        </button>
      </section>
    </main>
  );
}

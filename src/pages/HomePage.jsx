import { useNavigate } from 'react-router-dom';
import { text } from '../text/en';

export function HomePage() {
  const navigate = useNavigate();

  return (
    <main className="page-shell home-shell">
      <section className="home-intro">
        <h1 className="home-title">{text.home.title}</h1>
        <p className="home-subtitle">{text.home.subtitle}</p>
      </section>

      <section className="home-choice-grid" aria-label={text.home.title}>
        <button
          type="button"
          className="home-choice-card"
          onClick={() => navigate('/design')}
        >
          <span className="home-choice-title">{text.home.designCardTitle}</span>
          <span className="home-choice-subtitle">
            {text.home.designCardSubtitle}
          </span>
        </button>

        <button
          type="button"
          className="home-choice-card"
          onClick={() => navigate('/fix')}
        >
          <span className="home-choice-title">{text.home.fixCardTitle}</span>
          <span className="home-choice-subtitle">
            {text.home.fixCardSubtitle}
          </span>
        </button>
      </section>
    </main>
  );
}

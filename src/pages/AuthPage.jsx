import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { cleanPhoneDigits, isValidIndianMobile } from '../lib/phone';
import { text } from '../text/en';

export function AuthPage({ mode }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next');
  const safeNext = nextPath && nextPath.startsWith('/') ? nextPath : '';
  const isSignup = mode === 'signup';

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('user');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  function switchMode(nextMode) {
    setErrorMessage('');
    setInfoMessage('');
    const target = nextMode === 'signup' ? '/signup' : '/login';
    const suffix = safeNext ? `?next=${encodeURIComponent(safeNext)}` : '';
    navigate(`${target}${suffix}`, { replace: true });
  }

  function validateForm() {
    const trimmedEmail = email.trim();
    if (isSignup) {
      if (!fullName.trim()) {
        return text.auth.validation.nameRequired;
      }
      if (!isValidIndianMobile(phone)) {
        return text.auth.validation.phoneInvalid;
      }
      if (role !== 'user' && role !== 'client') {
        return text.auth.validation.roleInvalid;
      }
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      return text.auth.validation.emailRequired;
    }
    if (password.length < 6) {
      return text.auth.validation.passwordTooShort;
    }
    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        const normalizedPhone = cleanPhoneDigits(phone);
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              phone: normalizedPhone,
              role,
            },
          },
        });

        if (error) {
          setErrorMessage(error.message || text.common.genericError);
          return;
        }

        // If "Confirm email" is turned ON in Supabase, session is null until verified.
        if (data?.user && !data?.session) {
          setInfoMessage(text.auth.checkEmail);
          setPassword('');
          return;
        }
        if (safeNext) {
          navigate(safeNext, { replace: true });
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setErrorMessage(error.message || text.common.genericError);
          return;
        }
        if (safeNext) {
          navigate(safeNext, { replace: true });
        }
      }
    } catch (err) {
      setErrorMessage(err?.message || text.common.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-shell auth-shell">
      <div className="auth-hero">
        <h1 className="auth-brand">{text.appName}</h1>
        <p className="auth-tagline">{text.tagline}</p>
      </div>

      <section className="card">
        <div className="tab-row" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!isSignup}
            className={`tab-btn ${!isSignup ? 'is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            {text.auth.loginTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isSignup}
            className={`tab-btn ${isSignup ? 'is-active' : ''}`}
            onClick={() => switchMode('signup')}
          >
            {text.auth.signupTab}
          </button>
        </div>

        <h2 className="card-title">
          {isSignup ? text.auth.signupTitle : text.auth.loginTitle}
        </h2>

        {infoMessage && (
          <div className="alert alert-info" role="status">
            {infoMessage}
          </div>
        )}

        {errorMessage && (
          <div className="alert alert-error" role="alert">
            {errorMessage}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {isSignup && (
            <>
              <div className="field">
                <label htmlFor="full-name">{text.auth.fullNameLabel}</label>
                <input
                  id="full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={text.auth.fullNamePlaceholder}
                  disabled={submitting}
                />
              </div>

              <div className="field">
                <label htmlFor="phone">{text.auth.phoneLabel}</label>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={14}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={text.auth.phonePlaceholder}
                  disabled={submitting}
                />
                <span className="field-hint">{text.auth.phoneHint}</span>
              </div>

              <fieldset className="field role-fieldset" disabled={submitting}>
                <legend>{text.auth.roleLabel}</legend>
                <div className="role-grid">
                  <label
                    className={`role-option ${role === 'user' ? 'is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="user"
                      checked={role === 'user'}
                      onChange={() => setRole('user')}
                    />
                    <span className="role-option-title">{text.auth.roleUser}</span>
                    <span className="role-option-hint">{text.auth.roleUserHint}</span>
                  </label>

                  <label
                    className={`role-option ${role === 'client' ? 'is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="client"
                      checked={role === 'client'}
                      onChange={() => setRole('client')}
                    />
                    <span className="role-option-title">{text.auth.roleClient}</span>
                    <span className="role-option-hint">{text.auth.roleClientHint}</span>
                  </label>
                </div>
              </fieldset>
            </>
          )}

          <div className="field">
            <label htmlFor="email">{text.auth.emailLabel}</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={text.auth.emailPlaceholder}
              disabled={submitting}
            />
          </div>

          <div className="field">
            <label htmlFor="password">{text.auth.passwordLabel}</label>
            <input
              id="password"
              type="password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={text.auth.passwordPlaceholder}
              disabled={submitting}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting
              ? isSignup
                ? text.auth.signingUp
                : text.auth.loggingIn
              : isSignup
                ? text.auth.signupButton
                : text.auth.loginButton}
          </button>
        </form>

        <button
          type="button"
          className="link-button"
          onClick={() => switchMode(isSignup ? 'login' : 'signup')}
          disabled={submitting}
        >
          {isSignup ? text.auth.switchToLogin : text.auth.switchToSignup}
        </button>
      </section>
    </main>
  );
}

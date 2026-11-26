import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import logo from '../../img/Roam-To-Revel-Official-Horizontal-Logo-400x99.png';
import { FormField } from '../../components/FormField/FormField';
import { TextInput } from '../../components/TextInput/TextInput';
import { brandConfig } from '../../data/brandConfig';
import { usePortal } from '../store/portalStore';
import { Banner } from '../components/ui';
import { LoginTravelScene } from '../components/LoginTravelScene';
import '../styles/admin.css';
import '../styles/admin-theme.css';

export function LoginPage() {
  const { state, login } = usePortal();
  const navigate = useNavigate();
  const [email, setEmail] = useState('henin@roamtorevel.com');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  if (state.session.userId) return <Navigate to="/admin/dashboard" replace />;

  return (
    <div className="login-wrap">
      <section className="login-art">
        <div className="login-copy">
          <h1>Welcome back</h1>
          <p>{brandConfig.slogan}</p>
          <p className="login-sub">Enquiries, itineraries, bookings, payments and travel wallets — all in one place.</p>
          <ul className="login-travel-points">
            <li>Plan itineraries</li>
            <li>Track bookings</li>
            <li>Release wallets</li>
          </ul>
        </div>
        <LoginTravelScene className="login-scene" />
      </section>

      <section className="login-panel">
        <div className="login-panel-stack">
          <div className="login-brand">
            <img src={logo} alt="Roam To Revel" />
          </div>
          <form
            className="login-card"
            onSubmit={(event) => {
              event.preventDefault();
              const result = login({ email, password });
              if (!result.ok) {
                setError(result.error);
                return;
              }
              navigate('/admin/dashboard');
            }}
          >
          <h2>Sign in to Admin Portal</h2>
          <p className="muted login-hint">Demo sign-in. Any password is accepted. Use henin@roamtorevel.com, aswin@roamtorevel.com or gladwin@roamtorevel.com to open that desk.</p>
          <FormField id="login-email" label="Email ID" required error={error && !email ? 'Email is required.' : ''}>
            <TextInput id="login-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
          </FormField>
          <FormField id="login-password" label="Password" required>
            <TextInput id="login-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
          </FormField>
          <Banner>{error}</Banner>
          <button className="btn btn-primary login-submit" type="submit">Login</button>
          </form>
        </div>
      </section>
    </div>
  );
}

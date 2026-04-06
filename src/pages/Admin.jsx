import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Admin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');

  async function handleLogin(e) {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase not configured');
      return;
    }
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (authError) {
      setError(authError.message);
    } else {
      setSession(data.session);
    }
  }

  const inputStyle = {
    width: '100%',
    padding: '14px 16px',
    border: '2px solid #B8A884',
    borderRadius: 6,
    fontFamily: "'Crimson Pro', serif",
    fontSize: 16,
    background: '#FFFDF5',
    outline: 'none',
  };

  if (!session) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#D8CCAF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <form
          onSubmit={handleLogin}
          style={{
            background: '#FFFDF5',
            padding: 32,
            borderRadius: 8,
            border: '2px solid #B8A884',
            width: '100%',
            maxWidth: 400,
          }}
        >
          <h1
            style={{
              fontFamily: "'Amatic SC', cursive",
              fontSize: 36,
              color: '#2C2416',
              margin: '0 0 24px',
              textAlign: 'center',
            }}
          >
            Admin Login
          </h1>
          {error && (
            <div style={{ color: '#C14B4B', marginBottom: 12, fontSize: 14 }}>
              {error}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={inputStyle}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={inputStyle}
            />
            <button
              type="submit"
              style={{
                background: '#3B5D2E',
                color: '#F0EBE0',
                border: 'none',
                padding: '14px',
                borderRadius: 6,
                fontFamily: "'Amatic SC', cursive",
                fontSize: 22,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Log In
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#D8CCAF',
        padding: 20,
        fontFamily: "'Crimson Pro', serif",
      }}
    >
      <h1
        style={{
          fontFamily: "'Amatic SC', cursive",
          fontSize: 42,
          color: '#2C2416',
          margin: '0 0 24px',
        }}
      >
        Admin Dashboard
      </h1>
      <p style={{ color: '#594A35', fontStyle: 'italic' }}>
        Order management and inventory controls coming soon.
      </p>
    </div>
  );
}

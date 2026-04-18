import React, { useState } from 'react';
import { useMutation } from '@apollo/client';
import { LOGIN, REGISTER } from '../graphql/operations';

export default function Login({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const [login] = useMutation(LOGIN);
  const [register] = useMutation(REGISTER);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const mutation = isRegister ? register : login;
      const { data } = await mutation({ variables: { username, password } });
      const result = data[isRegister ? 'register' : 'login'];
      onLogin(result.user, result.token);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="login-page">
      <div className="login-box">
        <h1>⚽ Ahmed Kallel App</h1>
        <p>{isRegister ? 'Create an account' : 'Sign in to continue'}</p>
        {error && <div className="error-msg">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username</label>
            <input value={username} onChange={e => setUsername(e.target.value)} placeholder="admin" required />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="admin123" required />
          </div>
          <button className="btn btn-primary" type="submit" style={{ width: '100%', marginBottom: 12 }}>
            {isRegister ? 'Register' : 'Login'}
          </button>
        </form>
        <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => setIsRegister(!isRegister)}>
          {isRegister ? 'Already have an account? Login' : "Don't have an account? Register"}
        </button>
      </div>
    </div>
  );
}

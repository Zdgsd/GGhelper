import React, { useState } from 'react';

interface LoginProps {
  onLogin: () => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Using environment variables for credentials
    if (email === import.meta.env.VITE_LOGIN_EMAIL && password === import.meta.env.VITE_LOGIN_PASSWORD) {
      onLogin();
    } else {
      setError('Invalid credentials');
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-surface-soft">
      <form onSubmit={handleSubmit} className="bg-surface p-8 rounded-xl shadow-md border border-border-default w-full max-w-sm">
        <h2 className="text-2xl font-bold mb-6 text-text-heading">Login</h2>
        {error && <p className="text-destructive mb-4">{error}</p>}
        <input 
            type="email" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            placeholder="Email" 
            className="w-full p-2 mb-4 border border-border-default rounded-lg bg-surface-soft text-text-body" 
            required 
        />
        <input 
            type="password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            placeholder="Password" 
            className="w-full p-2 mb-6 border border-border-default rounded-lg bg-surface-soft text-text-body" 
            required 
        />
        <button type="submit" className="w-full p-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity">Login</button>
      </form>
    </div>
  );
};
export default Login;

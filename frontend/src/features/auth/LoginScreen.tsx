import React, { useState } from 'react';
import {
  Lock, ShieldCheck, KeyRound, Eye, EyeOff, AlertTriangle, BookOpen, ArrowRight, User, Mail, UserPlus
} from 'lucide-react';
import {
  AuthSessionState,
  loginWithCredentials,
  registerAccount,
  loginWithBackendToken,
  loginReadOnlyEducationalDemo,
} from '../../services/authSession';

interface LoginScreenProps {
  onAuthenticated: (session: AuthSessionState) => void;
  sessionNotice?: string | null;
}

type AuthTab = 'password' | 'token';

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated, sessionNotice }) => {
  const [activeTab, setActiveTab] = useState<AuthTab>('password');
  const [isRegisterMode, setIsRegisterMode] = useState(false);

  // Username/Email + Password state
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // API Access Token state
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);

  // Read-only demo state
  const [reviewerName, setReviewerName] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = isRegisterMode
        ? await registerAccount(identifier, email, password)
        : await loginWithCredentials(identifier, password);
      setPassword('');
      onAuthenticated(session);
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('failed to fetch')) {
        setError('Backend authentication server is offline. Start the FastAPI backend or use the Read-Only Educational Demo below.');
      } else {
        setError(msg || 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleTokenLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await loginWithBackendToken(token);
      setToken('');
      onAuthenticated(session);
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('failed to fetch')) {
        setError('Backend authentication server is offline. Unable to verify token remotely.');
      } else {
        setError(msg || 'Token verification failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const session = await loginReadOnlyEducationalDemo(reviewerName);
      onAuthenticated(session);
    } catch (err: any) {
      setError(err?.message || 'Unable to initialize read-only educational session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 font-mono font-bold text-white text-xl shadow-lg shadow-indigo-500/20">
            NX
          </div>
          <h1 className="font-mono font-bold text-2xl tracking-wider text-white">
            NEXTRADE<span className="text-cyan-400">.AI</span>
          </h1>
          <p className="text-xs font-mono text-slate-400 uppercase tracking-widest">
            Protected Options Workstation • Authentication Required
          </p>
        </div>

        {/* Read-Only Educational Notice */}
        <div className="bg-amber-950/40 border border-amber-500/30 rounded-lg p-3 text-xs font-mono text-amber-300 flex items-start space-x-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold uppercase tracking-wide">Read-Only Educational Mode</div>
            <p className="text-amber-200/80 text-[11px] mt-0.5 leading-relaxed">
              Protected dashboard routes require an authenticated session. No broker connections or live order execution are enabled.
            </p>
          </div>
        </div>

        {/* Session Expiration or Logout Notice */}
        {sessionNotice && (
          <div className="bg-cyan-950/40 border border-cyan-500/30 rounded-lg p-3 text-xs font-mono text-cyan-300 flex items-center space-x-2">
            <Lock className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>{sessionNotice}</span>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="bg-rose-950/50 border border-rose-500/40 rounded-lg p-3 text-xs font-mono text-rose-300">
            {error}
          </div>
        )}

        {/* Primary Authentication Card */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4 shadow-xl">
          {/* Auth Method Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg font-mono text-xs">
            <button
              type="button"
              onClick={() => { setActiveTab('password'); setError(null); }}
              className={`py-2 px-3 rounded-md font-bold flex items-center justify-center space-x-1.5 transition ${
                activeTab === 'password'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>ACCOUNT LOGIN</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('token'); setError(null); }}
              className={`py-2 px-3 rounded-md font-bold flex items-center justify-center space-x-1.5 transition ${
                activeTab === 'token'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>API TOKEN</span>
            </button>
          </div>

          {activeTab === 'password' ? (
            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              <div>
                <label htmlFor="auth-identifier-input" className="block text-[11px] font-mono text-slate-400 mb-1">
                  {isRegisterMode ? 'Username' : 'Username or Email'}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-identifier-input"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={isRegisterMode ? 'Choose a username (min 3 chars)' : 'Enter username or email...'}
                    autoComplete="username"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg pl-9 pr-3 py-2 text-xs font-mono text-white outline-none transition"
                  />
                </div>
              </div>

              {isRegisterMode && (
                <div>
                  <label htmlFor="auth-email-input" className="block text-[11px] font-mono text-slate-400 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-email-input"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="operator@example.com"
                      autoComplete="email"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg pl-9 pr-3 py-2 text-xs font-mono text-white outline-none transition"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-password-input" className="block text-[11px] font-mono text-slate-400 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isRegisterMode ? 'Minimum 8 characters...' : 'Enter your password...'}
                    autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg pl-9 pr-10 py-2 text-xs font-mono text-white outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !identifier.trim() || !password || (isRegisterMode && !email.trim())}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-mono font-bold tracking-wide flex items-center justify-center space-x-2 transition"
              >
                {isRegisterMode ? <UserPlus className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                <span>
                  {loading
                    ? 'AUTHENTICATING...'
                    : isRegisterMode
                    ? 'CREATE ACCOUNT & SIGN IN'
                    : 'SIGN IN'}
                </span>
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => { setIsRegisterMode(!isRegisterMode); setError(null); }}
                  className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 underline"
                >
                  {isRegisterMode ? 'Already have an account? Sign In' : 'Need an account? Create one'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleTokenLogin} className="space-y-3">
              <div>
                <label htmlFor="access-token-input" className="block text-[11px] font-mono text-slate-400 mb-1.5">
                  Backend API Access Token
                </label>
                <div className="relative">
                  <input
                    id="access-token-input"
                    type={showToken ? 'text' : 'password'}
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Enter server-issued Bearer token..."
                    autoComplete="current-password"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg px-3 py-2 text-xs font-mono text-white pr-10 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken(!showToken)}
                    aria-label={showToken ? 'Hide token' : 'Show token'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !token.trim()}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-mono font-bold tracking-wide flex items-center justify-center space-x-2 transition"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'VERIFYING...' : 'VERIFY & SIGN IN'}</span>
              </button>
            </form>
          )}

          {/* Divider */}
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-800" />
            </div>
            <div className="relative flex justify-center text-[10px] font-mono uppercase">
              <span className="bg-slate-900 px-2 text-slate-500">Or Standalone Read-Only Demo</span>
            </div>
          </div>

          {/* Standalone Educational Demo Session */}
          <div className="space-y-2.5">
            <input
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="Reviewer label (optional, e.g. Portfolio Demo)"
              className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 outline-none transition"
            />
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 rounded-lg text-xs font-mono font-semibold flex items-center justify-center space-x-2 transition"
            >
              <BookOpen className="w-4 h-4" />
              <span>ENTER READ-ONLY EDUCATIONAL DEMO</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <p className="text-[10px] font-mono text-slate-500 text-center">
              30-minute read-only session • Clearly labelled synthetic sample data • Disabled when backend auth is active
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

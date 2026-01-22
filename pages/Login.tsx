// ============================================================================
// MINUTESMASTER - LOGIN PAGE (PostgreSQL Version)
// ============================================================================
// Supports both demo mode (email-only) and full authentication with password
// ============================================================================

import React, { useState } from 'react';
import { useMoM } from '../context/MoMContext';
import { LogIn, ShieldCheck, Zap, BarChart3, UserPlus, ArrowLeft } from 'lucide-react';

const Login: React.FC = () => {
  const { login, register } = useMoM();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // ============================================================================
  // HANDLERS
  // ============================================================================

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!password) {
      setError('Password is required.');
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      const success = await login(email, password);
      
      if (!success) {
        setError('Login failed. Please check your email and password.');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during login.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      const success = await register(email, password, fullName);
      
      if (!success) {
        setError('Registration failed. Email may already be in use.');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during registration.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col md:flex-row font-sans overflow-hidden">
      {/* Branding Section */}
      <div className="hidden md:flex flex-1 flex-col justify-center p-20 bg-gradient-to-br from-slate-900 to-blue-900/40 relative">
        <div className="absolute top-10 left-10">
          <h1 className="text-2xl font-bold text-blue-400">MinutesMaster</h1>
        </div>
        
        <div className="max-w-md space-y-8 animate-fade-in">
          <div className="space-y-4">
            <h2 className="text-5xl font-extrabold text-white leading-tight">
              Reinvent your <span className="text-blue-500">Meetings.</span>
            </h2>
            <p className="text-xl text-slate-300">
              Transform chaotic conversations into structured, actionable insights with AI-driven Minutes of Meeting.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 pt-10">
            <div className="flex flex-col gap-2">
              <Zap className="text-blue-500" size={32} />
              <h4 className="text-white font-semibold">AI Extraction</h4>
              <p className="text-sm text-slate-400">Identify tasks automatically.</p>
            </div>
            <div className="flex flex-col gap-2">
              <BarChart3 className="text-blue-500" size={32} />
              <h4 className="text-white font-semibold">Track Progress</h4>
              <p className="text-sm text-slate-400">Monitor overdue actions.</p>
            </div>
          </div>
        </div>
        
        {/* Abstract Background Element */}
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] -mr-48 -mb-48"></div>
      </div>

      {/* Login/Register Form Section */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-950">
        <div className="w-full max-w-sm space-y-8">
          <div className="text-center md:text-left">
            <div className="md:hidden mb-6 flex justify-center">
              <h1 className="text-3xl font-bold text-blue-400">MinutesMaster</h1>
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">
              {mode === 'login' ? 'Welcome Back' : 'Create Account'}
            </h3>
            <p className="text-slate-400">
              {mode === 'login' 
                ? 'Please sign in to access your repository.' 
                : 'Register to start managing your meetings.'}
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-900/20 border border-red-800 text-red-400 px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          {/* Login Form */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Work Email</label>
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full bg-slate-900 border border-slate-800 text-white p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all placeholder:text-slate-600"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Password</label>
                <input 
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-slate-900 border border-slate-800 text-white p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all placeholder:text-slate-600"
                />
              </div>

              <button 
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold p-4 rounded-xl shadow-lg shadow-blue-900/20 transition-all flex items-center justify-center gap-3 active:scale-[0.98] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <LogIn size={20} />
                    Sign In
                  </>
                )}
              </button>
            </form>
          )}

          {/* Register Form */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Full Name</label>
                <input 
                  type="text" 
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full bg-slate-900 border border-slate-800 text-white p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all placeholder:text-slate-600"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Work Email</label>
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full bg-slate-900 border border-slate-800 text-white p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all placeholder:text-slate-600"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Password</label>
                <input 
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full bg-slate-900 border border-slate-800 text-white p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all placeholder:text-slate-600"
                />
              </div>

              <button 
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold p-4 rounded-xl shadow-lg shadow-blue-900/20 transition-all flex items-center justify-center gap-3 active:scale-[0.98] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <UserPlus size={20} />
                    Create Account
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); }}
                className="w-full text-slate-400 hover:text-white flex items-center justify-center gap-2 py-2 transition-colors"
              >
                <ArrowLeft size={16} />
                Back to Sign In
              </button>
            </form>
          )}

          <div className="flex items-center gap-2 justify-center p-4 bg-slate-900/40 rounded-xl border border-slate-800">
            <ShieldCheck className="text-green-500" size={16} />
            <span className="text-xs text-slate-400">Enterprise Grade Security Enabled</span>
          </div>

          {mode === 'login' && (
            <div className="text-center space-y-3">
              <div className="flex items-center gap-4">
                <div className="flex-1 h-px bg-slate-800"></div>
                <span className="text-xs text-slate-500">OR</span>
                <div className="flex-1 h-px bg-slate-800"></div>
              </div>
              <button 
                onClick={() => { setMode('register'); setError(null); }}
                className="w-full bg-slate-800 hover:bg-slate-700 text-white font-medium p-4 rounded-xl transition-all flex items-center justify-center gap-3"
              >
                <UserPlus size={20} />
                Create New Account
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;

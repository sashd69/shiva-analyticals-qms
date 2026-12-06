import React, { useState, useEffect } from 'react';
import { FlaskConical, Eye, EyeOff, Lock, User, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api, apiEnabled } from '../../services/api';

const LoginForm: React.FC = () => {
  const [credentials, setCredentials] = useState({
    username: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [signup, setSignup] = useState({ firstName: '', lastName: '', email: '', password: '', confirm: '', role: 'sales' });
  const [info, setInfo] = useState<{ allowSelfSignup: boolean; firstRun: boolean; signupRoles: string[]; showDemoAccounts: boolean } | null>(null);

  // What the server allows: is sign-up open, is this the very first visit, which roles can be chosen
  useEffect(() => {
    if (!apiEnabled) return;
    api.getPublicSettings().then(s => {
      setInfo(s);
      if (s?.firstRun) setMode('signup');
      if (s && s.signupRoles.length === 1) setSignup(prev => ({ ...prev, role: s.signupRoles[0] }));
    });
  }, []);

  const canSignUp = !apiEnabled || info?.allowSelfSignup !== false;
  const isSignup = apiEnabled && mode === 'signup' && canSignUp;

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (signup.password.length < 8) return setError('Password must be at least 8 characters');
    if (signup.password !== signup.confirm) return setError('Passwords do not match');
    setIsLoading(true);
    try {
      const failure = await api.register({
        firstName: signup.firstName, lastName: signup.lastName,
        email: signup.email, password: signup.password, role: signup.role
      });
      if (failure) return setError(failure);
      // Account created: sign straight in
      const ok = await login(signup.email, signup.password);
      if (!ok) setError('Account created, but sign in failed. Try signing in.');
    } catch {
      setError('Cannot reach the server. Is the API running?');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    
    try {
      const success = await login(credentials.username, credentials.password);
      if (!success) {
        setError('Invalid email or password');
      }
    } catch (error) {
      console.error('Login failed:', error);
      setError('An error occurred during login');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = () => {
    setCredentials({
      username: 'sales@shivaanalyticals.com',
      password: 'password123'
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setCredentials(prev => ({
      ...prev,
      [name]: value
    }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo and Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4 shadow-lg">
            <FlaskConical className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Shiva Analyticals</h1>
          <p className="text-gray-600">{isSignup ? (info?.firstRun ? 'Welcome! Create your account to get started' : 'Create your account') : 'Sign in to your account'}</p>
        </div>

        {/* Login Form */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
          {isSignup ? (
            <form onSubmit={handleSignup} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="su-first" className="block text-sm font-medium text-gray-700 mb-1">First name</label>
                  <input id="su-first" required maxLength={100} value={signup.firstName}
                    onChange={e => setSignup(s => ({ ...s, firstName: e.target.value }))}
                    className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label htmlFor="su-last" className="block text-sm font-medium text-gray-700 mb-1">Last name</label>
                  <input id="su-last" required maxLength={100} value={signup.lastName}
                    onChange={e => setSignup(s => ({ ...s, lastName: e.target.value }))}
                    className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label htmlFor="su-email" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input id="su-email" type="email" required value={signup.email}
                  onChange={e => setSignup(s => ({ ...s, email: e.target.value }))}
                  className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-blue-500" />
              </div>
              {(info?.signupRoles?.length ?? 2) > 1 && (
              <div>
                <label htmlFor="su-role" className="block text-sm font-medium text-gray-700 mb-1">I work in</label>
                <select id="su-role" value={signup.role} onChange={e => setSignup(s => ({ ...s, role: e.target.value }))}
                  className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-blue-500">
                  <option value="sales">Sales</option>
                  <option value="support">Support</option>
                </select>
              </div>
              )}
              <div>
                <label htmlFor="su-pass" className="block text-sm font-medium text-gray-700 mb-1">Password (8+ characters)</label>
                <input id="su-pass" type="password" required minLength={8} value={signup.password}
                  onChange={e => setSignup(s => ({ ...s, password: e.target.value }))}
                  className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label htmlFor="su-confirm" className="block text-sm font-medium text-gray-700 mb-1">Confirm password</label>
                <input id="su-confirm" type="password" required value={signup.confirm}
                  onChange={e => setSignup(s => ({ ...s, confirm: e.target.value }))}
                  className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-blue-500" />
              </div>
              <button type="submit" disabled={isLoading}
                className="w-full flex justify-center py-3 px-4 rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200">
                {isLoading ? 'Creating account...' : 'Create account'}
              </button>
            </form>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Username Field */}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  value={credentials.username}
                  onChange={handleInputChange}
                  className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-gray-50 focus:bg-white"
                  placeholder="Enter your username"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={credentials.password}
                  onChange={handleInputChange}
                  className="block w-full pl-10 pr-12 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-gray-50 focus:bg-white"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center hover:text-gray-600 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400" />
                  )}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
            >
              {isLoading ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Signing in...
                </div>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
          )}
            {/* Error Message */}
            {error && (
              <div className="mt-2 flex items-center text-sm text-red-600">
                <AlertCircle className="h-4 w-4 mr-1" />
                {error}
              </div>
            )}


          {apiEnabled && canSignUp && !info?.firstRun && (
            <p className="mt-4 text-center text-sm text-gray-600">
              {isSignup ? 'Already have an account?' : 'New here?'}{' '}
              <button type="button" className="font-medium text-blue-600 hover:underline"
                onClick={() => { setMode(isSignup ? 'signin' : 'signup'); setError(null); }}>
                {isSignup ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          )}

          {/* Demo Credentials */}
          {!isSignup && (!apiEnabled || info?.showDemoAccounts) && (
          <div className="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <h3 className="text-sm font-medium text-gray-700 mb-2">Demo Credentials:</h3>
            <div className="text-xs text-gray-600 space-y-1">
              <div>Sales: <span className="font-mono text-black">sales@shivaanalyticals.com</span> / <span className="font-mono text-black">password123</span></div>
              <div>Admin: <span className="font-mono text-black">admin@shivaanalyticals.com</span> / <span className="font-mono text-black">password123</span></div>
              <div>Support: <span className="font-mono text-black">support@shivaanalyticals.com</span> / <span className="font-mono text-black">password123</span></div>
              <div>Management: <span className="font-mono text-black">management@shivaanalyticals.com</span> / <span className="font-mono text-black">password123</span></div>
              <button 
                onClick={handleDemoLogin}
                className="mt-2 w-full py-2 px-3 bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 transition-colors text-sm font-medium"
              >
                Use Demo Account
              </button>
            </div>
          </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center mt-8">
          <p className="text-sm text-gray-500">
             2025 Shiva Analyticals.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;
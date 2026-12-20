import { useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [demoToken, setDemoToken] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setMessage('');
        setDemoToken('');
        try {
            const res = await axios.post(`${API}/auth/forgot-password`, { email });
            setMessage(res.data.message);
            if (res.data.token) {
                setDemoToken(res.data.token);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Something went wrong');
        } finally {
            setLoading(false);
        }
    };

    const inputClass = "w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition";

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center px-4">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <span className="text-5xl">🏥</span>
                    <h1 className="text-3xl font-bold text-white mt-3">MedIntel <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">CDSS</span></h1>
                </div>

                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl p-8">
                    <h2 className="text-xl font-semibold text-white mb-2">Password Recovery</h2>
                    <p className="text-gray-400 text-sm mb-6">Enter your clinical email to receive a reset link.</p>

                    {error && <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm mb-4">{error}</div>}

                    {message && (
                        <div className="p-5 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl mb-6">
                            <p className="text-emerald-400 text-sm font-medium mb-3">{message}</p>
                            {demoToken && (
                                <Link
                                    to={`/reset-password/${demoToken}`}
                                    className="block w-full text-center py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition"
                                >
                                    📬 Open simulated Mail Hub & Reset
                                </Link>
                            )}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <input
                            type="email"
                            placeholder="Email Address"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className={inputClass}
                        />

                        <button type="submit" disabled={loading}
                            className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-blue-700 transition-all shadow-lg shadow-cyan-500/25 disabled:opacity-50">
                            {loading ? '⏳ Sending...' : 'Send Reset Link'}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <Link to="/" className="text-gray-400 hover:text-white text-sm transition">
                            Back to Sign In
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;

import { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

const Login = () => {
    const [isRegister, setIsRegister] = useState(false);
    const [form, setForm] = useState({ username: '', email: '', password: '', role: 'phw', specialty: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const endpoint = isRegister ? '/auth/register' : '/auth/login';
            const payload = isRegister ? form : { email: form.email, password: form.password };
            const res = await axios.post(`${API}${endpoint}`, payload);
            localStorage.setItem('token', res.data.token);
            localStorage.setItem('user', JSON.stringify(res.data.user));
            navigate('/dashboard');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Authentication failed');
        } finally { setLoading(false); }
    };

    const inputClass = "w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition";

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center px-4">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <span className="text-5xl">🏥</span>
                    <h1 className="text-3xl font-bold text-white mt-3">MedIntel <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">CDSS</span></h1>
                    <p className="text-gray-400 mt-1">Clinical Decision Support System</p>
                </div>

                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl p-8">
                    <h2 className="text-xl font-semibold text-white mb-6">{isRegister ? 'Create Account' : 'Sign In'}</h2>

                    {error && <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm mb-4">{error}</div>}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {isRegister && (
                            <input name="username" placeholder="Username" onChange={handleChange} required className={inputClass} />
                        )}
                        <input name="email" type="email" placeholder="Email" onChange={handleChange} required className={inputClass} />
                        <input name="password" type="password" placeholder="Password" onChange={handleChange} required className={inputClass} />

                        {isRegister && (
                            <>
                                <div>
                                    <label className="text-xs text-gray-400 block mb-1">Role</label>
                                    <select name="role" value={form.role} onChange={handleChange} className={inputClass}>
                                        <option value="phw" className="bg-slate-800">Primary Healthcare Worker</option>
                                        <option value="specialist" className="bg-slate-800">Specialist Doctor</option>
                                        <option value="admin" className="bg-slate-800">Admin</option>
                                    </select>
                                </div>
                                {form.role === 'specialist' && (
                                    <div>
                                        <label className="text-xs text-gray-400 block mb-1">Specialty</label>
                                        <select name="specialty" value={form.specialty} onChange={handleChange} className={inputClass}>
                                            <option value="" className="bg-slate-800">General</option>
                                            <option value="Cardiology" className="bg-slate-800">Cardiology</option>
                                            <option value="Pulmonology" className="bg-slate-800">Pulmonology</option>
                                            <option value="Neurology" className="bg-slate-800">Neurology</option>
                                            <option value="Gastroenterology" className="bg-slate-800">Gastroenterology</option>
                                            <option value="Internal Medicine" className="bg-slate-800">Internal Medicine</option>
                                            <option value="Emergency Medicine" className="bg-slate-800">Emergency Medicine</option>
                                        </select>
                                    </div>
                                )}
                            </>
                        )}

                        <button type="submit" disabled={loading}
                            className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-blue-700 transition-all shadow-lg shadow-cyan-500/25 disabled:opacity-50">
                            {loading ? '⏳ Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
                        </button>
                    </form>

                    <div className="mt-6 text-center space-y-3">
                        <button onClick={() => { setIsRegister(!isRegister); setError(''); }}
                            className="text-cyan-400 hover:text-cyan-300 text-sm block w-full transition">
                            {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Register"}
                        </button>
                        {!isRegister && (
                            <Link to="/forgot-password"
                                className="text-gray-500 hover:text-gray-300 text-xs transition block">
                                Forgot Password?
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;

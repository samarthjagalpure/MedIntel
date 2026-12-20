import { useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';

const API = `${import.meta.env.VITE_API_URL}/api`;

const DoctorDashboard = () => {
    const { emergency, acceptEmergency } = useSocket();
    const navigate = useNavigate();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [aiResponse, setAiResponse] = useState('');

    const handleQuery = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setAiResponse('');
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post(`${API}/patients/query`, { query }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setResults(res.data.patients || []);
            setAiResponse(res.data.interpretation || '');
        } catch {
            try {
                const token = localStorage.getItem('token');
                const res = await axios.get(`${API}/patients`, { headers: { Authorization: `Bearer ${token}` } });
                const allPatients = res.data;
                const lowerQuery = query.toLowerCase();
                const filtered = allPatients.filter((p: any) =>
                    p.name?.toLowerCase().includes(lowerQuery) ||
                    p.symptoms?.some((s: string) => s.toLowerCase().includes(lowerQuery)) ||
                    p.history?.some((h: string) => h.toLowerCase().includes(lowerQuery)) ||
                    p.riskLevel?.toLowerCase().includes(lowerQuery)
                );
                setResults(filtered);
                setAiResponse(`Found ${filtered.length} patient(s) matching "${query}"`);
            } catch { setAiResponse('Error processing query. Please try again.'); }
        } finally { setLoading(false); }
    };

    const suggestedQueries = [
        'Show all critical patients',
        'Patients with chest pain',
        'Patients over 60 years old',
        'Show patient history for diabetes',
        'High risk patients today'
    ];

    const getRiskBadge = (level: string) => {
        switch (level) {
            case 'Critical': return 'bg-red-500/20 text-red-400 border-red-500/30';
            case 'Moderate': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
            default: return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6">
            <div className="max-w-4xl mx-auto">
                <div className="mb-8 flex justify-between items-end">
                    <div>
                        <h1 className="text-3xl font-bold text-white">
                            <span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">Doctor's</span> Dashboard
                        </h1>
                        <p className="text-gray-400 mt-1">Ask questions about patient records using natural language</p>
                    </div>
                    <Link to="/specialist" className="px-4 py-2 bg-white/5 hover:bg-white/10 text-cyan-400 text-sm font-bold rounded-xl border border-cyan-500/30 transition shadow-lg">
                        View Clinical Queue →
                    </Link>
                </div>

                {/* Emergency Action Center (Doctor Side) */}
                {emergency && (
                    <div className="bg-red-600 rounded-2xl p-6 mb-8 shadow-[0_0_30px_rgba(220,38,38,0.3)] animate-in slide-in-from-top duration-500 border-2 border-red-500">
                        <div className="flex items-center justify-between gap-6">
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center text-3xl animate-bounce">🚨</div>
                                <div>
                                    <h2 className="text-xl font-black text-white uppercase tracking-tight">Active Global Emergency</h2>
                                    <p className="text-white/80 font-medium">Broadcasted clinical SOS requires immediate reception.</p>
                                </div>
                            </div>
                            <button
                                onClick={() => {
                                    acceptEmergency(emergency.caseId);
                                    navigate('/specialist');
                                }}
                                className="px-8 py-4 bg-white text-red-600 rounded-xl font-black uppercase tracking-widest hover:bg-gray-100 transition-all shadow-xl active:scale-95"
                            >
                                Accept & Respond
                            </button>
                        </div>
                    </div>
                )}

                {/* NLP Query Box */}
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 mb-6">
                    <form onSubmit={handleQuery} className="flex gap-3">
                        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Ask a question... e.g. 'Show all critical patients'"
                            className="flex-1 p-4 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 text-lg" />
                        <button type="submit" disabled={loading}
                            className="px-8 bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-xl font-semibold hover:shadow-lg hover:shadow-purple-500/25 transition-all disabled:opacity-50">
                            {loading ? '⏳' : '🔍 Ask'}
                        </button>
                    </form>

                    <div className="flex flex-wrap gap-2 mt-4">
                        {suggestedQueries.map(sq => (
                            <button key={sq} onClick={() => setQuery(sq)}
                                className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs text-gray-400 hover:text-purple-400 hover:border-purple-500/30 transition">
                                {sq}
                            </button>
                        ))}
                    </div>
                </div>

                {aiResponse && (
                    <div className="bg-purple-500/10 border border-purple-500/20 rounded-2xl p-6 mb-6">
                        <h3 className="text-sm font-semibold text-purple-400 mb-2">🤖 AI Interpretation</h3>
                        <p className="text-gray-300">{aiResponse}</p>
                    </div>
                )}

                {results.length > 0 && (
                    <div className="space-y-3">
                        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Results ({results.length})</h3>
                        {results.map((p: any) => (
                            <Link key={p._id} to={p.source === 'cdss' ? `/cases/${p._id}` : `/patient/${p._id}`}
                                className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-xl p-5 hover:bg-white/10 transition-all flex justify-between items-center group block">
                                <div>
                                    <h4 className="text-white font-semibold text-lg group-hover:text-purple-400 transition">{p.name || p.patientName}</h4>
                                    <p className="text-gray-500 text-sm">{p.age}y • {p.gender} • Symptoms: {p.symptoms?.join(', ') || 'None'}</p>
                                    {p.source === 'cdss' && <span className="text-[10px] text-purple-500/70 font-mono uppercase tracking-tighter">CDSS RECORD</span>}
                                </div>
                                <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getRiskBadge(p.riskLevel || 'Normal')}`}>
                                    {p.riskLevel || 'Normal'}
                                </span>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default DoctorDashboard;

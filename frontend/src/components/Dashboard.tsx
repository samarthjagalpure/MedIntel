import { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

interface Case {
    _id: string;
    patientName: string;
    age: number;
    gender: string;
    status: string;
    priority: number;
    symptoms: string[];
    aiRecommendation?: {
        riskLevel: string;
        confidenceScore: number;
        explanation: string;
    };
    createdAt: string;
}

const Dashboard = () => {
    const [cases, setCases] = useState<Case[]>([]);
    const [filter, setFilter] = useState('All');
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
    }, []);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API}/cases`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            // Adapt the /api/cases response (which is {cases: [], total: ...})
            const caseList = res.data.cases || [];
            setCases(caseList);
            localStorage.setItem('cachedCases', JSON.stringify(caseList));
        } catch {
            const cached = localStorage.getItem('cachedCases');
            if (cached) setCases(JSON.parse(cached));
        } finally {
            setLoading(false);
        }
    };

    const getPriorityBadge = (prio: number) => {
        if (prio === 5) return { label: 'Critical', bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30', dot: 'bg-red-500', glow: 'shadow-red-500/20' };
        if (prio >= 3) return { label: 'Moderate', bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30', dot: 'bg-yellow-500', glow: 'shadow-yellow-500/20' };
        return { label: 'Normal', bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/30', dot: 'bg-emerald-500', glow: 'shadow-emerald-500/20' };
    };

    const getTriageColor = (prio: number) => {
        if (prio === 5) return 'from-red-600 to-red-800';
        if (prio >= 3) return 'from-yellow-500 to-yellow-700';
        return 'from-emerald-500 to-emerald-700';
    };

    const filteredCases = filter === 'All' ? cases : cases.filter(c => {
        const badge = getPriorityBadge(c.priority);
        return badge.label === filter;
    });

    const counts = {
        total: cases.length,
        critical: cases.filter(c => c.priority === 5).length,
        moderate: cases.filter(c => c.priority >= 3 && c.priority < 5).length,
        normal: cases.filter(c => c.priority < 3).length,
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6 font-sans">
            {/* Status Bar */}
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-white">
                        Clinical <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">Decision</span> Support
                    </h1>
                    <p className="text-gray-400 mt-1">Primary Healthcare Dashboard</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${isOnline ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'}`}>
                        <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`}></div>
                        {isOnline ? 'System Sync: Active' : 'Offline Mode'}
                    </div>
                    <Link to="/cases/new" className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-cyan-500/25 transition-all">
                        + New Case
                    </Link>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                {[
                    { label: 'Total Cases', count: counts.total, color: 'from-blue-500 to-blue-700', icon: '📋' },
                    { label: 'Critical Risk', count: counts.critical, color: 'from-red-500 to-red-700', icon: '🚨' },
                    { label: 'Moderate Risk', count: counts.moderate, color: 'from-yellow-500 to-yellow-700', icon: '⚠️' },
                    { label: 'Normal Stat', count: counts.normal, color: 'from-emerald-500 to-emerald-700', icon: '✅' },
                ].map(s => (
                    <div key={s.label} className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5 hover:bg-white/10 transition-all duration-300">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-gray-400 text-xs uppercase tracking-wider">{s.label}</p>
                                <p className="text-3xl font-bold text-white mt-1">{s.count}</p>
                            </div>
                            <span className="text-2xl">{s.icon}</span>
                        </div>
                        <div className={`h-1 w-full bg-gradient-to-r ${s.color} rounded-full mt-3 opacity-50`}></div>
                    </div>
                ))}
            </div>

            {/* Filter */}
            <div className="flex gap-2 mb-6">
                {['All', 'Critical', 'Moderate', 'Normal'].map(f => (
                    <button key={f} onClick={() => setFilter(f)}
                        className={`px-5 py-2 rounded-xl text-sm font-medium transition-all duration-200 border ${filter === f ? 'bg-cyan-500 text-white border-cyan-400 shadow-lg shadow-cyan-500/25' : 'bg-white/5 text-gray-400 hover:bg-white/10 border-white/10'}`}>
                        {f}
                    </button>
                ))}
            </div>

            {/* Grid */}
            {loading ? (
                <div className="text-center py-20">
                    <div className="animate-spin w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p className="text-cyan-400 animate-pulse">Fetching clinical cases...</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredCases.map(c => {
                        const badge = getPriorityBadge(c.priority);
                        return (
                            <Link key={c._id} to={`/cases/${c._id}`} className={`bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 hover:bg-white/10 hover:shadow-xl ${badge.glow} transition-all duration-300 group block`}>
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h3 className="text-lg font-semibold text-white group-hover:text-cyan-400 transition">{c.patientName}</h3>
                                        <p className="text-gray-500 text-sm">{c.age}y • {c.gender} • {c.status.replace(/_/g, ' ')}</p>
                                    </div>
                                    <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${badge.bg} ${badge.text} border ${badge.border}`}>
                                        <div className={`w-2 h-2 rounded-full ${badge.dot} ${c.priority === 5 ? 'animate-pulse' : ''}`}></div>
                                        {badge.label}
                                    </div>
                                </div>

                                {/* Risk Bar */}
                                <div className="mb-4">
                                    <div className="flex justify-between text-xs mb-1.5">
                                        <span className="text-gray-400">AI Confidence</span>
                                        <span className={badge.text}>{((c.aiRecommendation?.confidenceScore || 0) * 100).toFixed(0)}%</span>
                                    </div>
                                    <div className="w-full bg-white/5 rounded-full h-1.5">
                                        <div className={`h-1.5 rounded-full bg-gradient-to-r ${getTriageColor(c.priority)} transition-all duration-700`}
                                            style={{ width: `${(c.aiRecommendation?.confidenceScore || 0) * 100}%` }}></div>
                                    </div>
                                </div>

                                {/* Symptoms */}
                                {c.symptoms && c.symptoms.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 mb-2">
                                        {c.symptoms.slice(0, 3).map((s, i) => (
                                            <span key={i} className="px-2 py-0.5 bg-white/5 border border-white/10 rounded-lg text-xs text-gray-300">{s}</span>
                                        ))}
                                        {c.symptoms.length > 3 && <span className="text-xs text-gray-500">+{c.symptoms.length - 3}</span>}
                                    </div>
                                )}
                            </Link>
                        );
                    })}
                </div>
            )}

            {filteredCases.length === 0 && !loading && (
                <div className="text-center py-20 text-gray-500">
                    <p className="text-5xl mb-6">🩺</p>
                    <p className="text-xl font-medium text-white mb-2">No active cases found</p>
                    <p className="mb-6">Start by creating a new patient case for AI analysis.</p>
                    <Link to="/cases/new" className="px-6 py-3 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all border border-white/10">
                        + Create First Case
                    </Link>
                </div>
            )}
        </div>
    );
};

export default Dashboard;

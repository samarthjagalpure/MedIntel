import { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

const CaseList = () => {
    const [cases, setCases] = useState<any[]>([]);
    const [filter, setFilter] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);

    useEffect(() => { fetchCases(); }, [filter, page]);

    const fetchCases = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const params: any = { page, limit: 12 };
            if (filter) params.status = filter;
            if (search) params.search = search;
            const res = await axios.get(`${API}/cases`, { headers: { Authorization: `Bearer ${token}` }, params });
            setCases(res.data.cases || []);
            setTotalPages(res.data.totalPages || 1);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const handleSearch = (e: React.FormEvent) => { e.preventDefault(); fetchCases(); };

    const statusBadge = (status: string) => {
        const map: any = {
            'NEW': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
            'AI_REVIEWED': 'bg-purple-500/20 text-purple-400 border-purple-500/30',
            'SECOND_OPINION_REQUESTED': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
            'DOCTOR_REVIEWED': 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
            'CLOSED': 'bg-gray-500/20 text-gray-400 border-gray-500/30'
        };
        return map[status] || map['NEW'];
    };

    const priorityLabel = (p: number) => {
        if (p >= 5) return { text: 'CRITICAL', color: 'text-red-400' };
        if (p >= 4) return { text: 'HIGH', color: 'text-orange-400' };
        if (p >= 3) return { text: 'MEDIUM', color: 'text-yellow-400' };
        return { text: 'LOW', color: 'text-emerald-400' };
    };

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.preventDefault();
        e.stopPropagation();
        if (!window.confirm('⚠️ Delete this clinical case permanently?')) return;
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`${API}/cases/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchCases();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Deletion failed');
        }
    };

    const handleEmergency = async (e: React.MouseEvent, id: string) => {
        e.preventDefault();
        e.stopPropagation();
        if (!window.confirm('🚨 Trigger Emergency for this case?')) return;
        try {
            const token = localStorage.getItem('token');
            await axios.post(`${API}/cases/${id}/emergency`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchCases();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Emergency trigger failed');
        }
    };

    const handleGlobalSos = async () => {
        if (cases.length === 0) return alert('No active cases to broadcast SOS for.');

        // Target the most urgent case in the current list (priority >= 4)
        const urgentCase = cases.find(c => c.priority >= 4 && c.status !== 'SECOND_OPINION_REQUESTED') || cases[0];

        if (!window.confirm(`🚨 BROADCAST GLOBAL EMERGENCY SOS?\n\nThis will instantly alert ALL General Doctors. Proceed?`)) return;

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post(`${API}/cases/${urgentCase._id}/emergency`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            alert(`📡 GLOBAL SOS BROADCAST! ${res.data.alertedCount} General Doctors notified.`);
            fetchCases();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Global SOS failed');
        }
    };

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const userRole = user.role;
    const userId = user.id;

    const statuses = ['', 'NEW', 'AI_REVIEWED', 'SECOND_OPINION_REQUESTED', 'DOCTOR_REVIEWED', 'CLOSED'];

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6">
            <div className="max-w-6xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-white"><span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">Case</span> Management</h1>
                        <p className="text-gray-400 mt-1">Clinical Decision Support Cases</p>
                    </div>
                    <div className="flex gap-3">
                        {userRole === 'phw' && (
                            <button
                                onClick={handleGlobalSos}
                                className="px-5 py-2.5 bg-red-600 text-white rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-red-500/30 hover:bg-red-700 transition-all animate-pulse"
                            >
                                🆘 GLOBAL SOS
                            </button>
                        )}
                        <Link to="/cases/new" className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-cyan-500/25 transition-all">+ New Case</Link>
                    </div>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-3 mb-6">
                    <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-[250px]">
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search patients..."
                            className="flex-1 p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500" />
                        <button type="submit" className="px-4 bg-white/10 rounded-xl text-white hover:bg-white/20 transition">🔍</button>
                    </form>
                    <div className="flex gap-1">
                        {statuses.map(s => (
                            <button key={s || 'all'} onClick={() => { setFilter(s); setPage(1); }}
                                className={`px-3 py-2 rounded-xl text-xs font-medium transition ${filter === s ? 'bg-cyan-500 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10 border border-white/10'}`}>
                                {s || 'All'}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Cases Grid */}
                {loading ? (
                    <div className="text-center py-20 text-cyan-400 animate-pulse">Loading cases...</div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {cases.map(c => {
                            const prio = priorityLabel(c.priority);
                            const canDelete = userRole === 'admin' || c.createdBy?._id === userId || c.createdBy === userId;
                            return (
                                <Link key={c._id} to={`/cases/${c._id}`}
                                    className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-all duration-300 group block relative overflow-hidden">
                                    <div className="flex justify-between items-start mb-3">
                                        <div>
                                            <h3 className="text-lg font-semibold text-white group-hover:text-cyan-400 transition">{c.patientName}</h3>
                                            <p className="text-gray-500 text-sm">{c.age}y • {c.gender}</p>
                                        </div>
                                        <div className="flex flex-col items-end gap-2">
                                            <div className="flex items-center gap-2">
                                                {userRole === 'phw' && c.priority < 5 && (
                                                    <button
                                                        onClick={(e) => handleEmergency(e, c._id)}
                                                        className="p-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-all shadow-md shadow-red-500/20"
                                                        title="Trigger Emergency"
                                                    >
                                                        🚨
                                                    </button>
                                                )}
                                                {canDelete && (
                                                    <button
                                                        onClick={(e) => handleDelete(e, c._id)}
                                                        className="opacity-0 group-hover:opacity-100 p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-all border border-red-500/20"
                                                        title="Delete Case"
                                                    >
                                                        🗑️
                                                    </button>
                                                )}
                                            </div>
                                            <span className={`text-xs font-bold ${prio.color}`}>P{c.priority} {prio.text}</span>
                                        </div>
                                    </div>
                                    <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusBadge(c.status)} mb-3`}>
                                        {c.status.replace(/_/g, ' ')}
                                    </div>
                                    {c.symptoms && c.symptoms.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 mb-3">
                                            {c.symptoms.slice(0, 3).map((s: string, i: number) => (
                                                <span key={i} className="px-2 py-0.5 bg-white/5 border border-white/10 rounded-lg text-xs text-gray-300">{s}</span>
                                            ))}
                                        </div>
                                    )}
                                    <p className="text-gray-500 text-xs">By: {c.createdBy?.username || 'Unknown'} • {new Date(c.createdAt).toLocaleDateString()}</p>

                                    {/* Emergency Indicator */}
                                    {c.priority >= 5 && (
                                        <div className="absolute top-0 right-0 w-16 h-16 pointer-events-none">
                                            <div className="absolute transform rotate-45 bg-red-600 text-[8px] font-bold text-white py-1 px-10 -right-8 top-2 shadow-lg">
                                                🚨 EMERGENCY
                                            </div>
                                        </div>
                                    )}
                                </Link>
                            );
                        })}
                    </div>
                )}

                {cases.length === 0 && !loading && (
                    <div className="text-center py-20 text-gray-500">
                        <p className="text-4xl mb-4">📋</p>
                        <p>No cases found</p>
                        <Link to="/cases/new" className="text-cyan-400 hover:text-cyan-300 mt-2 inline-block">Create a new case →</Link>
                    </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex justify-center gap-2 mt-8">
                        {Array.from({ length: totalPages }, (_, i) => (
                            <button key={i} onClick={() => setPage(i + 1)}
                                className={`px-4 py-2 rounded-xl text-sm ${page === i + 1 ? 'bg-cyan-500 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}>
                                {i + 1}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CaseList;

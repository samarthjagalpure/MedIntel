import { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

const SpecialistDashboard = () => {
    const [cases, setCases] = useState<any[]>([]);
    const [stats, setStats] = useState<any>({});
    const [filter, setFilter] = useState('SECOND_OPINION_REQUESTED');
    const [loading, setLoading] = useState(true);

    useEffect(() => { fetchData(); }, [filter]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const config = { headers: { Authorization: `Bearer ${token}` } };
            const [casesRes, statsRes] = await Promise.all([
                axios.get(`${API}/specialist/cases`, { ...config, params: { status: filter || undefined } }),
                axios.get(`${API}/specialist/stats`, config)
            ]);
            setCases(casesRes.data.cases || []);
            setStats(statsRes.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const priorityColor = (p: number) => p >= 4 ? 'text-red-400' : p >= 3 ? 'text-yellow-400' : 'text-emerald-400';

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6">
            <div className="max-w-6xl mx-auto">
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-white"><span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">Specialist</span> Dashboard</h1>
                    <p className="text-gray-400 mt-1">Your assigned cases and review queue</p>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    {[
                        { label: 'Pending Review', value: stats.pendingReview || 0, color: 'from-yellow-500 to-orange-500', icon: '⏳' },
                        { label: 'Reviewed', value: stats.reviewed || 0, color: 'from-emerald-500 to-green-500', icon: '✅' },
                        { label: 'Total Assigned', value: stats.totalAssigned || 0, color: 'from-blue-500 to-cyan-500', icon: '📋' },
                        { label: 'Specialty', value: stats.specialty || 'General', color: 'from-purple-500 to-pink-500', icon: '🩺', isText: true }
                    ].map((s, i) => (
                        <div key={i} className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5">
                            <div className="flex items-center gap-2 mb-2">
                                <span className="text-xl">{s.icon}</span>
                                <span className="text-gray-400 text-sm">{s.label}</span>
                            </div>
                            <p className={`text-2xl font-bold bg-gradient-to-r ${s.color} bg-clip-text text-transparent`}>
                                {(s as any).isText ? s.value : s.value}
                            </p>
                        </div>
                    ))}
                </div>

                {/* Filter */}
                <div className="flex gap-2 mb-6">
                    {['SECOND_OPINION_REQUESTED', 'DOCTOR_REVIEWED', ''].map(f => (
                        <button key={f || 'all'} onClick={() => setFilter(f)}
                            className={`px-3 py-2 rounded-xl text-xs font-medium transition ${filter === f ? 'bg-purple-500 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10 border border-white/10'}`}>
                            {f === '' ? 'All' : f === 'SECOND_OPINION_REQUESTED' ? 'Pending' : 'Reviewed'}
                        </button>
                    ))}
                </div>

                {/* Cases */}
                {loading ? (
                    <div className="text-center py-16 text-purple-400 animate-pulse">Loading cases...</div>
                ) : cases.length === 0 ? (
                    <div className="text-center py-16 text-gray-500">
                        <p className="text-4xl mb-4">🩺</p>
                        <p>No cases in this queue</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {cases.map(c => (
                            <Link key={c._id} to={`/specialist/review/${c._id}`}
                                className={`bg-white/5 backdrop-blur-xl border ${c.priority >= 5 ? 'border-red-500/50 shadow-lg shadow-red-500/20 animate-pulse' : 'border-white/10'} rounded-2xl p-6 hover:bg-white/10 transition-all duration-300 flex items-center justify-between block relative overflow-hidden`}
                            >
                                {c.priority >= 5 && (
                                    <div className="absolute top-0 right-0 px-3 py-1 bg-red-600 text-[10px] font-bold text-white rounded-bl-xl uppercase tracking-widest shadow-lg"> SOS </div>
                                )}
                                <div className="flex items-center gap-4">
                                    <div className={`w-3 h-3 rounded-full ${c.priority >= 4 ? 'bg-red-500 animate-pulse' : c.priority >= 3 ? 'bg-yellow-500' : 'bg-emerald-500'}`}></div>
                                    <div>
                                        <h3 className="text-white font-semibold">{c.patientName}</h3>
                                        <div className="flex flex-col gap-0.5 mt-0.5">
                                            <p className="text-gray-400 text-xs">
                                                {c.age}y • {c.gender} • By <span className="text-cyan-400 font-medium">{c.createdBy?.username || 'PHW'}</span>
                                            </p>
                                            {(c.createdBy?.clinicName || c.createdBy?.contactInfo?.address) && (
                                                <p className="text-gray-500 text-[10px] italic">
                                                    📍 {c.createdBy?.clinicName}{c.createdBy?.contactInfo?.address ? ` | ${c.createdBy.contactInfo.address}` : ''}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="flex flex-wrap gap-1 max-w-[200px]">
                                        {c.symptoms?.slice(0, 2).map((s: string, i: number) => (
                                            <span key={i} className="px-2 py-0.5 bg-white/5 rounded-lg text-xs text-gray-300">{s}</span>
                                        ))}
                                    </div>
                                    <span className={`text-sm font-bold ${priorityColor(c.priority)}`}>P{c.priority}</span>
                                    <span className="text-gray-400 text-xs">{new Date(c.createdAt).toLocaleDateString()}</span>
                                    <span className="text-purple-400 text-sm">Review →</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default SpecialistDashboard;

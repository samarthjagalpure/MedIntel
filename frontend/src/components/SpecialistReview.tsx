import { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams, useNavigate, Link } from 'react-router-dom';
import ChatPanel from './ChatPanel';

const API = `${import.meta.env.VITE_API_URL}/api`;

const SpecialistReview = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({ diagnosis: '', recommendation: '', notes: '', agreesWithAI: false });

    useEffect(() => { fetchCase(); }, [id]);

    const fetchCase = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API}/cases/${id}`, { headers: { Authorization: `Bearer ${token}` } });
            setData(res.data);
        } catch { }
        finally { setLoading(false); }
    };

    const submitOpinion = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.diagnosis || !form.recommendation) return alert('Diagnosis and recommendation are required');
        setSubmitting(true);
        try {
            const token = localStorage.getItem('token');
            await axios.post(`${API}/cases/${id}/specialist-opinion`, form, { headers: { Authorization: `Bearer ${token}` } });
            navigate('/specialist');
        } catch (err: any) { alert(err.response?.data?.message || 'Failed'); }
        finally { setSubmitting(false); }
    };

    if (loading) return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-purple-400 animate-pulse">Loading...</div>;
    if (!data) return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-red-400">Case not found</div>;

    const c = data.case;
    const ai = c.aiRecommendation;
    const existing = data.opinions || [];
    const inputClass = "w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 transition";

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 py-8 px-4">
            <div className="max-w-6xl mx-auto">
                <Link to="/specialist" className="text-purple-400 hover:text-purple-300 text-sm mb-4 inline-block">← Back to Queue</Link>
                <h1 className="text-3xl font-bold text-white mb-1"><span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">Review</span> – {c.patientName}</h1>
                <p className="text-gray-400 mb-2">{c.age}y • {c.gender} • Priority: {c.priority}</p>
                {c.createdBy && (
                    <div className="flex items-center gap-2 mb-6 text-[11px] text-gray-500">
                        <span className="text-cyan-500 font-bold uppercase">Source:</span>
                        <span>{c.createdBy.username}</span>
                        {c.createdBy.clinicName && <span>• {c.createdBy.clinicName}</span>}
                        {c.createdBy.contactInfo?.address && <span>• 📍 {c.createdBy.contactInfo.address}</span>}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Patient Data */}
                    <div className="space-y-4">
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-3">Patient Data</h3>
                            <div className="grid grid-cols-2 gap-3 mb-4">
                                {[
                                    { l: 'BP', v: c.vitals?.bloodPressure },
                                    { l: 'HR', v: `${c.vitals?.heartRate} bpm` },
                                    { l: 'Temp', v: `${c.vitals?.temperature}°F` },
                                    { l: 'SpO2', v: `${c.vitals?.spO2}%` }
                                ].map((v, i) => (
                                    <div key={i} className="bg-white/5 rounded-xl p-3 text-center">
                                        <p className="text-white text-sm font-medium">{v.v}</p><p className="text-gray-500 text-xs">{v.l}</p>
                                    </div>
                                ))}
                            </div>
                            <p className="text-xs text-gray-500 uppercase mb-2">Symptoms</p>
                            <div className="flex flex-wrap gap-1.5 mb-3">
                                {c.symptoms?.map((s: string, i: number) => <span key={i} className="px-2 py-1 bg-yellow-500/10 rounded-lg text-yellow-300 text-xs">{s}</span>)}
                            </div>
                            <p className="text-xs text-gray-500 uppercase mb-2 mt-3">History</p>
                            <div className="flex flex-wrap gap-1.5">
                                {c.medicalHistory.map((h: string, i: number) => <span key={i} className="px-2 py-1 bg-blue-500/10 rounded-lg text-blue-300 text-xs">{h}</span>)}
                            </div>
                        </div>

                        {/* Clinical Attachments (OCR) */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                                📄 Clinical Attachments
                            </h3>
                            {c.attachments?.length > 0 ? (
                                <div className="space-y-3">
                                    {c.attachments.map((a: any, i: number) => (
                                        <div key={i} className="p-3 bg-white/5 border border-white/10 rounded-xl">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-white text-xs font-medium truncate max-w-[150px]" title={a.originalName}>{a.originalName}</span>
                                                <a href={`${import.meta.env.VITE_API_URL}/uploads/${a.filename}`} download={a.originalName} target="_blank" rel="noreferrer"
                                                    className="px-3 py-1 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 text-[10px] font-bold rounded-lg transition border border-cyan-500/20">
                                                    Download
                                                </a>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-gray-500 text-xs italic">No reports or prescriptions uploaded.</p>
                            )}
                        </div>
                    </div>

                    {/* AI Recommendation */}
                    <div>
                        {ai && (
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                                <h3 className="text-sm font-semibold text-purple-400 uppercase tracking-wider mb-4">🤖 AI Recommendation</h3>
                                <div className={`text-center py-3 rounded-xl mb-4 ${ai.riskLevel === 'HIGH' ? 'bg-red-500/10 text-red-400' : ai.riskLevel === 'MEDIUM' ? 'bg-yellow-500/10 text-yellow-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                                    <p className="text-2xl font-bold">{ai.riskLevel}</p>
                                    <p className="text-xs opacity-60">Confidence: {((ai.confidenceScore || 0) * 100).toFixed(0)}%</p>
                                </div>
                                {ai.diagnoses?.map((d: any, i: number) => (
                                    <div key={i} className="flex justify-between py-1 border-b border-white/5">
                                        <span className="text-white text-sm">{d.name}</span>
                                        <span className="text-cyan-400 text-xs">{(d.probability * 100).toFixed(0)}%</span>
                                    </div>
                                ))}
                                {ai.redFlags?.length > 0 && (
                                    <div className="mt-3 p-3 bg-red-500/10 rounded-xl"><p className="text-red-400 text-xs font-semibold">⚠️ Red Flags</p>
                                        {ai.redFlags.map((f: string, i: number) => <p key={i} className="text-red-300 text-sm">{f}</p>)}
                                    </div>
                                )}
                                {ai.recommendedTests?.length > 0 && (
                                    <div className="mt-3"><p className="text-xs text-gray-500 uppercase mb-1">Tests</p>
                                        <div className="flex flex-wrap gap-1">{ai.recommendedTests.map((t: string, i: number) => <span key={i} className="px-2 py-0.5 bg-emerald-500/10 rounded-lg text-emerald-300 text-xs">{t}</span>)}</div>
                                    </div>
                                )}
                                <p className="text-gray-500 text-xs mt-3 italic">{ai.explanation}</p>
                            </div>
                        )}
                    </div>

                    {/* Opinion Form + Chat */}
                    <div className="space-y-4">
                        {/* Existing opinions */}
                        {existing.length > 0 && (
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                <p className="text-xs text-gray-500 uppercase mb-2">Previous Opinions</p>
                                {existing.map((o: any, i: number) => (
                                    <div key={i} className="p-3 bg-white/5 rounded-xl mb-2 last:mb-0">
                                        <p className="text-white text-sm font-medium">{o.diagnosis}</p>
                                        <p className="text-gray-400 text-xs">{o.recommendation}</p>
                                    </div>
                                ))}
                            </div>
                        )}

                        {c.status === 'SECOND_OPINION_REQUESTED' && (
                            <form onSubmit={submitOpinion} className="bg-white/5 border border-white/10 rounded-2xl p-6">
                                <h3 className="text-sm font-semibold text-emerald-400 uppercase tracking-wider mb-4">📝 Your Opinion</h3>
                                <textarea placeholder="Your diagnosis" value={form.diagnosis} onChange={e => setForm({ ...form, diagnosis: e.target.value })} rows={2} required className={inputClass + " mb-3"} />
                                <textarea placeholder="Your recommendation" value={form.recommendation} onChange={e => setForm({ ...form, recommendation: e.target.value })} rows={2} required className={inputClass + " mb-3"} />
                                <textarea placeholder="Additional notes" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} className={inputClass + " mb-3"} />
                                <label className="flex items-center gap-2 mb-4 text-sm text-gray-300 cursor-pointer">
                                    <input type="checkbox" checked={form.agreesWithAI} onChange={e => setForm({ ...form, agreesWithAI: e.target.checked })} className="rounded" />
                                    I agree with the AI recommendation
                                </label>
                                <button type="submit" disabled={submitting}
                                    className="w-full py-3 bg-gradient-to-r from-emerald-500 to-green-600 text-white font-semibold rounded-xl hover:from-emerald-600 hover:to-green-700 transition-all shadow-lg shadow-emerald-500/25 disabled:opacity-50">
                                    {submitting ? '⏳ Submitting...' : '✅ Submit Opinion'}
                                </button>
                            </form>
                        )}

                        {/* Chat */}
                        {id && <ChatPanel caseId={id} height="h-72" />}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SpecialistReview;

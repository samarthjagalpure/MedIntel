import { useEffect, useState, useRef, useMemo } from 'react';
import axios from 'axios';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';
import { WebRTCService } from '../services/WebRTCService';
import CallButton from './telemedicine/CallButton';
import CallModal from './telemedicine/CallModal';
import ChatPanel from './ChatPanel';

const API = `${import.meta.env.VITE_API_URL}/api`;

const CaseDetail = () => {
    const { id } = useParams();

    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [requesting, setRequesting] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [specialists, setSpecialists] = useState<any[]>([]);
    const [selectedSpec, setSelectedSpec] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const navigate = useNavigate();
    const [idDeleting, setIdDeleting] = useState(false);
    const [idEscalating, setIdEscalating] = useState(false);
    const userRole = JSON.parse(localStorage.getItem('user') || '{}').role || 'phw';
    const userId = JSON.parse(localStorage.getItem('user') || '{}').id;
    const { socket } = useSocket();

    // Telemedicine State
    const [callModalOpen, setCallModalOpen] = useState(false);
    const [callType, setCallType] = useState<'audio' | 'video' | null>(null);
    const [isIncoming, setIsIncoming] = useState(false);
    const [callerId, setCallerId] = useState('');
    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
    const [pendingOffer, setPendingOffer] = useState<any>(null);

    const webrtcService = useMemo(() => new WebRTCService(
        (stream) => setRemoteStream(stream),
        (candidate) => socket?.emit('ice_candidate', { caseId: id, candidate })
    ), [socket, id]);

    useEffect(() => {
        fetchCase();
        fetchSpecialists();

        const joinCall = () => socket?.emit('join_call', { caseId: id, userId });
        if (socket && id) {
            socket.on('connect', joinCall);
            if (socket.connected) joinCall();

            socket.on('incoming_call', (data: { offer: any, callerId: string, callType: 'audio' | 'video' }) => {
                setPendingOffer(data.offer);
                setCallerId(data.callerId);
                setIsIncoming(true);
                setCallType(data.callType);
                setCallModalOpen(true);
            });

            socket.on('call_answered', async (data: { answer: any }) => {
                try { await webrtcService.setRemoteAnswer(data.answer); } catch (err) { console.error("Call answer failed", err); }
            });

            socket.on('ice_candidate', async (data: { candidate: any }) => {
                try { await webrtcService.addIceCandidate(data.candidate); } catch (err) { console.error("ICE exchange failed", err); }
            });

            socket.on('call_ended', () => {
                webrtcService.close();
                setLocalStream(null);
                setRemoteStream(null);
                setCallModalOpen(false);
            });
        }

        return () => {
            socket?.off('connect', joinCall);
            socket?.off('incoming_call');
            socket?.off('call_answered');
            socket?.off('ice_candidate');
            socket?.off('call_ended');
        };
    }, [id, socket, userId, webrtcService]);

    const handleStartCall = async (type: 'audio' | 'video') => {
        if (!socket?.connected) { alert('Call server disconnected. Please retry.'); return; }
        try {
            setCallType(type);
            setCallModalOpen(true);
            setIsIncoming(false);

            const stream = await webrtcService.initLocalStream(type === 'video', true);
            setLocalStream(stream);

            const offer = await webrtcService.createOffer();
            socket?.emit('call_user', { caseId: id, offer, callerId: userId, callType: type });
        } catch (err) {
            webrtcService.close();
            setLocalStream(null);
            setRemoteStream(null);
            alert('Could not start call: ' + (err instanceof Error ? err.message : String(err)));
            setCallModalOpen(false);
        }
    };

    const handleAnswerCall = async () => {
        try {
            const stream = await webrtcService.initLocalStream(callType === 'video', true);
            setLocalStream(stream);

            const answer = await webrtcService.createAnswer(pendingOffer);
            setIsIncoming(false);
            socket?.emit('answer_call', { caseId: id, answer });
        } catch (err) {
            alert('Could not answer call: Media access denied');
            handleEndCall();
        }
    };

    const handleEndCall = () => {
        socket?.emit('end_call', { caseId: id });
        webrtcService.close();
        setLocalStream(null);
        setRemoteStream(null);
        setCallModalOpen(false);
    };

    const fetchSpecialists = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API}/specialist/list`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSpecialists(res.data);
        } catch (err) { console.error('Failed to fetch specialists', err); }
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
            const token = localStorage.getItem('token');
            const formData = new FormData();
            formData.append('document', file);
            await axios.post(`${API}/cases/${id}/attachments`, formData, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
            });
            fetchCase();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Upload failed');
        } finally {
            setUploading(false);
        }
    };

    const fetchCase = async () => {
        setLoading(true);
        setError('');
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API}/cases/${id}`, { headers: { Authorization: `Bearer ${token}` } });
            setData(res.data);
        } catch (err: any) {
            setError(err.response?.data?.message || err.message || 'Failed to load case');
        }
        finally { setLoading(false); }
    };

    const requestSecondOpinion = async () => {
        setRequesting(true);
        try {
            const token = localStorage.getItem('token');
            await axios.put(`${API}/cases/${id}/request-second-opinion`,
                { assignedSpecialist: selectedSpec || undefined },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            fetchCase();
        } catch (err: any) { alert(err.response?.data?.message || 'Failed'); }
        finally { setRequesting(false); }
    };

    const handleEmergency = async () => {
        if (!window.confirm('🚨 TRIGGER EMERGENCY ESCALATION?\n\nThis will instantly set this case to EMERGENCY priority and auto-assign a General Doctor for immediate consultation.')) return;
        setIdEscalating(true);
        try {
            const token = localStorage.getItem('token');
            await axios.post(`${API}/cases/${id}/emergency`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            await fetchCase();
            alert('🚨 EMERGENCY ALERT SENT! A General Doctor has been assigned and notified.');
        } catch (err: any) {
            alert(err.response?.data?.message || 'Failed to trigger emergency');
        } finally {
            setIdEscalating(false);
        }
    };



    const handleDelete = async () => {
        if (!window.confirm('⚠️ PERMANENTLY DELETE THIS CASE?\n\nThis action cannot be undone. All clinical data, AI analysis, and specialist opinions will be lost.')) return;
        setIdDeleting(true);
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`${API}/cases/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            navigate('/cases');
        } catch (err: any) {
            alert(err.response?.data?.message || 'Failed to delete case');
            setIdDeleting(false);
        }
    };

    if (loading) return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-cyan-400 animate-pulse text-xl font-medium">🩺 Loading clinical case...</div>;

    if (error || !data) return (
        <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-center p-4">
            <div className="text-red-400 text-5xl mb-4">⚠️</div>
            <h2 className="text-2xl font-bold text-white mb-2">{error || 'Case Not Found'}</h2>
            <Link to="/cases" className="text-cyan-400 hover:text-cyan-300 mt-4">← Return to Case Queue</Link>
        </div>
    );

    const c = data.case;
    const ai = c.aiRecommendation;
    const opinions = data.opinions || [];

    const riskColor = ai?.riskLevel === 'HIGH' ? 'text-red-400' : ai?.riskLevel === 'MEDIUM' ? 'text-yellow-400' : 'text-emerald-400';

    // Intelligent Specialty Matching Logic
    const getRecommendedSpecialties = (symptoms: string[] = []) => {
        const mapping: any = {
            'Cardiology': ['chest pain', 'palpitations', 'shortness of breath', 'bp', 'heart'],
            'Neurology': ['headache', 'seizures', 'numbness', 'dizziness', 'paralysis', 'brain', 'nerve'],
            'Orthopedics': ['joint pain', 'back pain', 'fracture', 'bone', 'knee', 'shoulder', 'muscle'],
            'Dermatology': ['rash', 'itching', 'skin', 'lesion', 'acne', 'burn'],
            'Gastroenterology': ['stomach pain', 'nausea', 'vomiting', 'diarrhea', 'acid', 'liver'],
            'Endocrinology': ['sugar', 'diabetes', 'thyroid', 'hormone', 'insulin'],
            'Pulmonology': ['cough', 'breathing', 'asthma', 'wheezing', 'lung', 'chest congestion'],
            'Gynecology': ['pregnancy', 'period', 'menstrual', 'maternity'],
            'General Practice': ['fever', 'cold', 'flu', 'fatigue', 'weakness', 'body ache']
        };

        const recommended = new Set<string>();
        symptoms.forEach(s => {
            const lowerS = s.toLowerCase();
            Object.keys(mapping).forEach(specialty => {
                if (mapping[specialty].some((keyword: string) => lowerS.includes(keyword))) {
                    recommended.add(specialty);
                }
            });
        });
        return Array.from(recommended);
    };

    const recommendedSpecialties = getRecommendedSpecialties(c.symptoms);

    const filteredSpecialists = specialists.filter(s => {
        const matchesSearch = s.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
            s.specialty?.toLowerCase().includes(searchQuery.toLowerCase());

        // Strict Filter: Only show if specialty matches recommended ones
        // If no recommendations are found (unrecognized symptoms), show all matching search
        const isRecommended = recommendedSpecialties.includes(s.specialty);
        const shouldShow = recommendedSpecialties.length > 0 ? isRecommended : true;

        return matchesSearch && shouldShow;
    }).sort((a, b) => {
        // Boost recommended specialties just in case, though they are likely the only ones here
        const aRec = recommendedSpecialties.includes(a.specialty) ? 1 : 0;
        const bRec = recommendedSpecialties.includes(b.specialty) ? 1 : 0;
        return bRec - aRec;
    });



    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 py-8 px-4">
            <div className="max-w-5xl mx-auto">
                {/* Header */}
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <Link to="/cases" className="text-cyan-400 hover:text-cyan-300 text-sm mb-1 inline-block">← Back to cases</Link>
                        <h1 className="text-3xl font-bold text-white">{c.patientName}</h1>
                        <p className="text-gray-400">{c.age}y • {c.gender} • Case #{c._id.slice(-6)}</p>
                        {c.createdBy && (
                            <div className="flex items-center gap-2 mt-2 text-[11px] text-gray-500">
                                <span className="text-cyan-500 font-bold uppercase">Source:</span>
                                <span>{c.createdBy.username}</span>
                                {c.createdBy.clinicName && <span>• {c.createdBy.clinicName}</span>}
                                {c.createdBy.contactInfo?.address && <span>• 📍 {c.createdBy.contactInfo.address}</span>}
                            </div>
                        )}
                    </div>
                    <div className="text-right flex flex-col items-end gap-3">
                        <div className="flex items-center gap-3">
                            {userRole === 'phw' && c.priority < 5 && (
                                <button
                                    onClick={handleEmergency}
                                    disabled={idEscalating}
                                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-lg shadow-red-500/30 transition-all animate-pulse"
                                >
                                    {idEscalating ? '🚨 ESCALATING...' : '🚨 EMERGENCY'}
                                </button>
                            )}
                            <div className="text-right">
                                <span className={`text-2xl font-bold ${riskColor}`}>{ai?.riskLevel || 'N/A'}</span>
                                <p className="text-gray-500 text-sm">{c.status.replace(/_/g, ' ')}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column: Patient + Vitals */}
                    <div className="space-y-6">

                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-4">Vitals</h3>
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { label: 'BP', value: c.vitals?.bloodPressure, icon: '🩸' },
                                    { label: 'HR', value: `${c.vitals?.heartRate} bpm`, icon: '💓' },
                                    { label: 'Temp', value: `${c.vitals?.temperature}°F`, icon: '🌡️' },
                                    { label: 'SpO2', value: `${c.vitals?.spO2}%`, icon: '🫁' }
                                ].map((v, i) => (
                                    <div key={i} className="bg-white/5 rounded-xl p-3 text-center">
                                        <span className="text-lg">{v.icon}</span>
                                        <p className="text-white font-medium text-sm mt-1">{v.value}</p>
                                        <p className="text-gray-500 text-xs">{v.label}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-3">Symptoms</h3>
                            <div className="flex flex-wrap gap-2">
                                {c.symptoms?.map((s: string, i: number) => (
                                    <span key={i} className="px-3 py-1 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-yellow-300 text-sm">{s}</span>
                                ))}
                            </div>
                            {c.medicalHistory?.length > 0 && (
                                <>
                                    <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-3 mt-4">History</h3>
                                    <div className="flex flex-wrap gap-2">
                                        {c.medicalHistory.map((h: string, i: number) => (
                                            <span key={i} className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-lg text-blue-300 text-sm">{h}</span>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Documents & OCR */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-4">📄 Documents & OCR</h3>

                            <input type="file" ref={fileInputRef} onChange={handleUpload} className="hidden" accept=".jpg,.jpeg,.png,.pdf" />
                            <button onClick={() => fileInputRef.current?.click()} disabled={uploading}
                                className="w-full py-2.5 bg-white/5 border border-white/10 text-white rounded-xl text-sm font-medium hover:bg-white/10 transition disabled:opacity-50">
                                {uploading ? '⏳ Processing...' : '📤 Upload Report / Rx'}
                            </button>

                            {/* Existing Attachments */}
                            {c.attachments?.length > 0 && (
                                <div className="mt-4 space-y-3">
                                    {c.attachments.map((doc: any, i: number) => (
                                        <div key={i} className="p-3 bg-white/5 border border-white/5 rounded-xl">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="text-white text-xs font-medium truncate max-w-[120px]" title={doc.originalName}>{doc.originalName}</span>
                                                <div className="flex gap-2">
                                                    <a href={`${import.meta.env.VITE_API_URL}/uploads/${doc.filename}`} download={doc.originalName} target="_blank" rel="noreferrer"
                                                        className="px-2 py-0.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 text-[10px] font-bold rounded transition border border-cyan-500/20">
                                                        Download
                                                    </a>
                                                    <span className="text-gray-500 text-[10px]">{new Date(doc.uploadDate).toLocaleDateString()}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Second Opinion Selection */}
                        {userRole === 'phw' && (c.status === 'AI_REVIEWED' || c.status === 'NEW') && (
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
                                <h3 className="text-sm font-semibold text-amber-400 uppercase tracking-wider">Clinical Consultation</h3>

                                <div>
                                    <label className="text-xs text-gray-500 block mb-2 uppercase font-semibold">🔍 Find & Match Specialist</label>

                                    {/* Search Input */}
                                    <input
                                        type="text"
                                        placeholder="Search by name or specialty..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full bg-slate-800 border border-white/10 rounded-t-xl px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-cyan-500/30 outline-none transition mb-0"
                                    />

                                    {/* Scrollable List */}
                                    <div className="max-h-48 overflow-y-auto bg-slate-800/50 border-x border-b border-white/10 rounded-b-xl scrollbar-thin scrollbar-thumb-white/10">
                                        <div
                                            onClick={() => setSelectedSpec('')}
                                            className={`px-4 py-3 cursor-pointer hover:bg-white/5 transition border-b border-white/5 flex justify-between items-center ${selectedSpec === '' ? 'bg-cyan-500/10' : ''}`}
                                        >
                                            <div>
                                                <p className="text-white text-sm font-medium">🤖 Auto-Assign System</p>
                                                <p className="text-gray-500 text-[10px]">Least busy specialist matching symptoms</p>
                                            </div>
                                            {selectedSpec === '' && <span className="text-cyan-400 text-xs">Selected</span>}
                                        </div>

                                        {filteredSpecialists.map(s => {
                                            const isRecommended = recommendedSpecialties.includes(s.specialty);
                                            return (
                                                <div
                                                    key={s._id}
                                                    onClick={() => s.isAvailable && setSelectedSpec(s._id)}
                                                    className={`px-4 py-3 cursor-pointer transition border-b border-white/5 flex justify-between items-center ${!s.isAvailable ? 'opacity-40 cursor-not-allowed' : 'hover:bg-white/5'} ${selectedSpec === s._id ? 'bg-cyan-500/10' : ''}`}
                                                >
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="text-white text-sm font-medium">Dr. {s.username}</p>
                                                            {isRecommended && (
                                                                <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 text-[8px] font-bold uppercase rounded border border-emerald-500/30">
                                                                    Recommended
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-gray-500 text-[10px]">{s.specialty || 'General Practice'} • {s.caseloadCount} active cases</p>
                                                    </div>
                                                    <div className="text-right">
                                                        {selectedSpec === s._id ? (
                                                            <span className="text-cyan-400 text-xs font-medium">Selected</span>
                                                        ) : !s.isAvailable ? (
                                                            <span className="text-red-400 text-[10px] uppercase font-bold tracking-tight">Busy</span>
                                                        ) : (
                                                            <span className="text-gray-600 text-[10px] uppercase font-bold tracking-tight">Available</span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {filteredSpecialists.length === 0 && (
                                            <div className="px-4 py-8 text-center bg-slate-800/20">
                                                <p className="text-gray-500 text-xs mb-1">
                                                    {recommendedSpecialties.length > 0
                                                        ? `No available specialists for: ${recommendedSpecialties.join(', ')}`
                                                        : 'No doctors found matching your search.'}
                                                </p>
                                                {recommendedSpecialties.length > 0 && (
                                                    <button
                                                        onClick={() => setSearchQuery('')}
                                                        className="text-cyan-400 text-[10px] hover:underline uppercase font-bold"
                                                    >
                                                        Clear Search
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <button onClick={requestSecondOpinion} disabled={requesting}
                                    className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white font-semibold rounded-xl hover:from-amber-600 hover:to-orange-700 transition-all shadow-lg shadow-orange-500/25 disabled:opacity-50">
                                    {requesting ? '⏳ Requesting...' : '🩺 Request Consultation'}
                                </button>
                            </div>
                        )}

                        {/* Danger Zone */}
                        {(userRole === 'admin' || c.createdBy?._id === userId || c.createdBy === userId) && (
                            <div className="bg-red-500/5 border border-red-500/10 rounded-2xl p-6">
                                <h3 className="text-sm font-semibold text-red-500 uppercase tracking-wider mb-3">Danger Zone</h3>
                                <button
                                    onClick={handleDelete}
                                    disabled={idDeleting}
                                    className="w-full py-2.5 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs font-bold hover:bg-red-500/20 transition disabled:opacity-50"
                                >
                                    {idDeleting ? '⏳ Deleting...' : '🗑️ Delete Clinical Case'}
                                </button>
                                <p className="text-[10px] text-gray-500 mt-2 text-center uppercase tracking-tighter">This action cannot be undone</p>
                            </div>
                        )}
                    </div>

                    {/* Middle Column: AI Recommendation */}
                    <div className="space-y-6">
                        {ai && (
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                                <h3 className="text-sm font-semibold text-purple-400 uppercase tracking-wider mb-4">🤖 AI Analysis</h3>
                                <div className="mb-4">
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-gray-400 text-sm">Confidence</span>
                                        <span className="text-white font-medium">{((ai.confidenceScore || 0) * 100).toFixed(0)}%</span>
                                    </div>
                                    <div className="w-full bg-white/5 rounded-full h-2.5">
                                        <div className="bg-gradient-to-r from-cyan-500 to-purple-500 h-2.5 rounded-full transition-all" style={{ width: `${(ai.confidenceScore || 0) * 100}%` }}></div>
                                    </div>
                                </div>

                                {ai.diagnoses?.length > 0 && (
                                    <div className="mb-4">
                                        <p className="text-xs text-gray-500 uppercase mb-2">Possible Diagnoses</p>
                                        {ai.diagnoses.map((d: any, i: number) => (
                                            <div key={i} className="flex justify-between items-center py-1.5 border-b border-white/5">
                                                <span className="text-white text-sm">{d.name}</span>
                                                <span className="text-cyan-400 text-xs">{(d.probability * 100).toFixed(0)}%</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {ai.redFlags?.length > 0 && (
                                    <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                                        <p className="text-xs text-red-400 uppercase font-semibold mb-1">⚠️ Red Flags</p>
                                        {ai.redFlags.map((f: string, i: number) => (
                                            <p key={i} className="text-red-300 text-sm">{f}</p>
                                        ))}
                                    </div>
                                )}

                                {ai.recommendedTests?.length > 0 && (
                                    <div className="mb-4">
                                        <p className="text-xs text-gray-500 uppercase mb-2">Recommended Tests</p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {ai.recommendedTests.map((t: string, i: number) => (
                                                <span key={i} className="px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-300 text-xs">{t}</span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {ai.recommendations?.length > 0 && (
                                    <div>
                                        <p className="text-xs text-gray-500 uppercase mb-2">Recommendations</p>
                                        <ul className="space-y-1">
                                            {ai.recommendations.map((r: string, i: number) => (
                                                <li key={i} className="text-gray-300 text-sm flex items-start gap-2"><span className="text-cyan-400 mt-0.5">•</span>{r}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                <p className="text-gray-500 text-xs mt-4 italic">{ai.explanation}</p>
                            </div>
                        )}
                    </div>

                    {/* Right Column: Opinions + Chat */}
                    <div className="space-y-6">
                        {/* Specialist Opinions */}
                        {opinions.length > 0 && (
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                                <h3 className="text-sm font-semibold text-emerald-400 uppercase tracking-wider mb-4">🩺 Specialist Opinions</h3>
                                {opinions.map((op: any, i: number) => (
                                    <div key={i} className="mb-4 p-4 bg-white/5 rounded-xl border border-white/5">
                                        <p className="text-white font-medium">{op.diagnosis}</p>
                                        <p className="text-gray-300 text-sm mt-1">{op.recommendation}</p>
                                        {op.notes && <p className="text-gray-500 text-xs mt-2 italic">{op.notes}</p>}
                                        <div className="flex justify-between mt-2">
                                            <span className="text-gray-500 text-xs">Dr. {op.specialistId?.username}</span>
                                            <span className={`text-xs ${op.agreesWithAI ? 'text-emerald-400' : 'text-yellow-400'}`}>
                                                {op.agreesWithAI ? '✅ Agrees with AI' : '⚡ Differs from AI'}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Assigned Specialist */}
                        {c.assignedSpecialist && (
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                <p className="text-gray-400 text-xs uppercase mb-1">Assigned Specialist</p>
                                <p className="text-white font-medium">Dr. {c.assignedSpecialist.username}</p>
                                <p className="text-gray-500 text-sm">{c.assignedSpecialist.specialty || 'General'}</p>

                                <CallButton
                                    onStartCall={handleStartCall}
                                    isDoctorAssigned={!!c.assignedSpecialist}
                                />
                            </div>
                        )}

                        {c.status !== 'CLOSED' && id && (
                            <ChatPanel caseId={id} />
                        )}
                    </div>
                </div>
            </div>

            <CallModal
                isOpen={callModalOpen}
                onClose={() => setCallModalOpen(false)}
                callType={callType}
                isIncoming={isIncoming}
                callerName={
                    isIncoming
                        ? (callerId === c.assignedSpecialist?._id ? `Dr. ${c.assignedSpecialist.username}` : "PHW")
                        : "Connecting..."
                }
                onAnswer={handleAnswerCall}
                onEnd={handleEndCall}
                localStream={localStream}
                remoteStream={remoteStream}
            />
        </div>
    );
};

export default CaseDetail;

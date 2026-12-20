import { useEffect, useState } from 'react';
import axios from 'axios';
import { useSocket } from '../context/SocketContext';
import { useNavigate } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

const EmergencyOverlay = () => {
    const { emergency, response, clearEmergency, acceptEmergency } = useSocket();
    const navigate = useNavigate();
    const [pulse, setPulse] = useState(false);

    const openChat = async () => {
        const phwId = emergency?.phwId;
        const phwEmail = emergency?.phw?.email;
        const token = localStorage.getItem('token');

        if (phwId) {
            navigate(`/direct-chat/${phwId}`);
            return;
        }
        if (phwEmail) {
            try {
                const res = await axios.post(`${API}/direct-chat/lookup`, { email: phwEmail }, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (res.data?.id) {
                    navigate(`/direct-chat/${res.data.id}`);
                    return;
                }
            } catch (e) {
                console.warn('PHW lookup failed:', e);
            }
        }
        navigate('/specialist');
    };

    useEffect(() => {
        if (emergency || response) {
            const interval = setInterval(() => setPulse(p => !p), 500);
            return () => clearInterval(interval);
        }
    }, [emergency, response]);

    // SIDE 1: CLINICIAN RECEIVES SOS
    if (emergency) {
        const phw = emergency.phw;
        return (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
                <div className={`max-w-lg w-full bg-slate-900 border-4 ${pulse ? 'border-red-600' : 'border-red-900'} rounded-3xl p-8 shadow-[0_0_60px_rgba(220,38,38,0.5)] transition-colors duration-500`}>

                    {/* Header */}
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-16 h-16 bg-red-600 rounded-full flex items-center justify-center animate-pulse shrink-0">
                            <span className="text-4xl">🚨</span>
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white uppercase tracking-tight italic">Global SOS Active</h2>
                            <p className="text-red-400 font-semibold text-sm">Immediate clinical attention required</p>
                        </div>
                    </div>

                    {/* PHW Info Panel */}
                    {phw && (
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-6 space-y-3">
                            <h3 className="text-[10px] font-black text-cyan-400 uppercase tracking-widest border-b border-white/10 pb-2">
                                📡 Broadcast Origin — PHW Information
                            </h3>

                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-cyan-500/10 rounded-full flex items-center justify-center text-xl border border-cyan-500/20 shrink-0">
                                    {phw.name?.[0]?.toUpperCase() || '?'}
                                </div>
                                <div>
                                    <p className="text-white font-bold text-lg leading-tight">{phw.name || 'Unknown PHW'}</p>
                                    <p className="text-gray-400 text-xs">Primary Healthcare Worker</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-1">
                                {phw.clinic && phw.clinic !== 'Not specified' && (
                                    <div className="bg-white/5 rounded-xl p-3">
                                        <p className="text-[9px] text-gray-500 uppercase tracking-widest mb-0.5">Clinic</p>
                                        <p className="text-white text-sm font-semibold leading-snug">{phw.clinic}</p>
                                    </div>
                                )}
                                {phw.address && (
                                    <div className="bg-white/5 rounded-xl p-3">
                                        <p className="text-[9px] text-gray-500 uppercase tracking-widest mb-0.5">Location</p>
                                        <p className="text-gray-300 text-sm leading-snug">{phw.address}</p>
                                    </div>
                                )}
                                {phw.email && (
                                    <div className="bg-white/5 rounded-xl p-3">
                                        <p className="text-[9px] text-gray-500 uppercase tracking-widest mb-0.5">Email</p>
                                        <p className="text-gray-300 text-xs leading-snug break-all">{phw.email}</p>
                                    </div>
                                )}
                                {phw.phone && (
                                    <div className="bg-white/5 rounded-xl p-3">
                                        <p className="text-[9px] text-gray-500 uppercase tracking-widest mb-0.5">Phone</p>
                                        <a href={`tel:${phw.phone}`} className="text-emerald-400 font-bold text-sm hover:underline">{phw.phone}</a>
                                    </div>
                                )}
                            </div>

                            {phw.phone && (
                                <a href={`tel:${phw.phone}`} className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-400 rounded-xl font-bold text-sm transition-all mt-2">
                                    <span>📞</span> Call PHW Directly
                                </a>
                            )}
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-col gap-3">
                        <button
                            onClick={async () => {
                                acceptEmergency(emergency.caseId, emergency.phwId);
                                clearEmergency();
                                await openChat();
                            }}
                            className="w-full py-4 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2"
                        >
                            <span>🚑</span> ACCEPT & OPEN CHAT
                        </button>

                        <button
                            onClick={clearEmergency}
                            className="w-full py-3 bg-white/5 hover:bg-white/10 text-gray-400 rounded-xl font-medium transition-all"
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
                <div className="absolute inset-0 border-[20px] border-red-600/10 pointer-events-none animate-ping"></div>
            </div>
        );
    }

    // SIDE 2: PHW RECEIVES CONFIRMATION
    if (response) {
        return (
            <div className="fixed bottom-8 right-8 z-[9999] animate-in slide-in-from-right duration-500">
                <div className="bg-slate-900 border-2 border-emerald-500 rounded-2xl p-6 shadow-2xl shadow-emerald-500/20 max-w-sm">
                    <div className="flex items-start gap-4">
                        <div className="w-12 h-12 bg-emerald-500/20 rounded-full flex items-center justify-center text-2xl shrink-0">🩺</div>
                        <div>
                            <h4 className="text-emerald-400 font-bold uppercase tracking-wider text-sm mb-1">Emergency Acknowledged</h4>
                            <p className="text-white font-medium leading-tight mb-3">{response.message}</p>
                            <button
                                onClick={clearEmergency}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-all"
                            >
                                DISMISS
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return null;
};

export default EmergencyOverlay;

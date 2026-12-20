import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useSocket } from '../context/SocketContext';
import { useNavigate } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

interface SentSOS {
    id: string;
    timestamp: Date;
    status: 'pending' | 'accepted';
    doctorId?: string;
    doctorName?: string;
    acceptedAt?: Date;
}

const PHWEmergencyDashboard = () => {
    const { sosAccepted, clearSOSAccepted, mySentSOS, addSentSOS } = useSocket();
    const navigate = useNavigate();
    const [pulse, setPulse] = useState(false);
    const hasActive = mySentSOS.some(s => s.status === 'pending');
    const alertRef = useRef<HTMLDivElement>(null);

    // Pulse animation for pending SOS
    useEffect(() => {
        if (hasActive) {
            const interval = setInterval(() => setPulse(p => !p), 600);
            return () => clearInterval(interval);
        }
    }, [hasActive]);

    // When doctor accepts, auto-scroll to the alert banner
    useEffect(() => {
        if (sosAccepted) {
            setTimeout(() => alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
        }
    }, [sosAccepted]);

    const sendSOS = async () => {
        const token = localStorage.getItem('token');
        try {
            await axios.post(`${API}/sos/global`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const newSOS: SentSOS = {
                id: Math.random().toString(36).slice(2),
                timestamp: new Date(),
                status: 'pending'
            };
            addSentSOS(newSOS);
        } catch (err: any) {
            alert('Failed to send SOS: ' + (err.response?.data?.message || err.message));
        }
    };

    const openChatWithDoctor = async (doctorId: string | undefined) => {
        if (!doctorId) return;
        navigate(`/direct-chat/${doctorId}`);
    };

    const user = JSON.parse(localStorage.getItem('user') || '{}');

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-red-950/10 to-slate-950 px-4 pt-8 pb-16">
            <div className="max-w-2xl mx-auto space-y-6">

                {/* Header */}
                <div className="text-center">
                    <h1 className="text-3xl font-black text-white tracking-tight">🚨 Emergency Center</h1>
                    <p className="text-gray-400 text-sm mt-1">Send a Global SOS and track doctor responses</p>
                </div>

                {/* Doctor Accepted Banner */}
                {sosAccepted && (
                    <div ref={alertRef} className="rounded-2xl border border-emerald-500/40 bg-emerald-950/20 p-5 shadow-lg shadow-emerald-500/10 animate-pulse-slow">
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 bg-emerald-500/20 rounded-full flex items-center justify-center text-2xl shrink-0">🩺</div>
                            <div className="flex-1">
                                <h3 className="text-emerald-400 font-black text-lg">Doctor Responded!</h3>
                                <p className="text-white font-medium mt-0.5">{sosAccepted.message}</p>
                                <div className="flex gap-3 mt-4">
                                    <button
                                        onClick={() => openChatWithDoctor(sosAccepted.doctorId)}
                                        className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-sm transition-all active:scale-95"
                                    >
                                        <span>💬</span> Open Chat with Dr. {sosAccepted.doctorName}
                                    </button>
                                    <button
                                        onClick={clearSOSAccepted}
                                        className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-gray-400 rounded-xl text-sm transition-all"
                                    >
                                        Dismiss
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* SOS Send Panel */}
                <div className={`rounded-3xl border-4 p-7 transition-colors duration-500 ${hasActive
                    ? pulse ? 'border-red-500 bg-red-950/30' : 'border-red-800 bg-red-950/20'
                    : 'border-white/10 bg-white/[0.03]'
                    }`}>
                    <div className="text-center space-y-4">
                        <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center text-4xl ${hasActive ? 'bg-red-600 animate-pulse' : 'bg-red-600/20 border border-red-600/30'}`}>
                            🚨
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white">
                                {hasActive ? '⚡ SOS Active — Awaiting Doctor' : 'Send Emergency SOS'}
                            </h2>
                            <p className="text-gray-400 text-sm mt-1">
                                {hasActive
                                    ? 'Your SOS has been broadcast to all available doctors'
                                    : 'Broadcast an urgent alert to all doctors on the platform'}
                            </p>
                        </div>

                        <button
                            onClick={sendSOS}
                            disabled={hasActive}
                            className="w-full max-w-xs mx-auto py-4 bg-red-600 hover:bg-red-700 disabled:bg-red-900/40 disabled:text-red-700 text-white rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2"
                        >
                            <span>🆘</span>
                            {hasActive ? 'SOS Sent — Waiting...' : 'Send Global SOS'}
                        </button>
                    </div>
                </div>

                {/* PHW Info Summary */}
                <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
                    <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-3">Your Information Sent with SOS</h3>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                            <p className="text-gray-500 text-xs">Name</p>
                            <p className="text-white font-semibold">{user.username || '—'}</p>
                        </div>
                        <div>
                            <p className="text-gray-500 text-xs">Role</p>
                            <p className="text-white font-semibold capitalize">{user.role || '—'}</p>
                        </div>
                    </div>
                </div>

                {/* SOS History */}
                {mySentSOS.length > 0 && (
                    <div className="space-y-3">
                        <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest">SOS History (This Session)</h3>
                        {mySentSOS.map(sos => (
                            <div key={sos.id} className={`rounded-2xl border p-5 transition-all ${sos.status === 'accepted'
                                ? 'border-emerald-500/30 bg-emerald-950/10'
                                : 'border-red-500/20 bg-red-950/10'
                                }`}>
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className={`w-2 h-2 rounded-full ${sos.status === 'accepted' ? 'bg-emerald-500' : 'bg-red-500 animate-pulse'}`} />
                                            <span className={`text-xs font-black uppercase tracking-widest ${sos.status === 'accepted' ? 'text-emerald-400' : 'text-red-400'}`}>
                                                {sos.status === 'accepted' ? `✅ Accepted by Dr. ${sos.doctorName}` : '⏳ Awaiting doctor response'}
                                            </span>
                                        </div>
                                        <p className="text-gray-500 text-xs mt-1">
                                            Sent: {new Date(sos.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                            {sos.acceptedAt && (
                                                <> · Accepted: {new Date(sos.acceptedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</>
                                            )}
                                        </p>
                                    </div>

                                    {sos.status === 'accepted' && sos.doctorId && (
                                        <button
                                            onClick={() => openChatWithDoctor(sos.doctorId)}
                                            className="flex items-center gap-2 px-4 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-400 rounded-xl text-sm font-bold transition-all shrink-0"
                                        >
                                            <span>💬</span> Chat
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

            </div>
        </div>
    );
};

export default PHWEmergencyDashboard;

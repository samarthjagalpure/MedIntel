import { useState } from 'react';
import axios from 'axios';

const API = `${import.meta.env.VITE_API_URL}/api`;

/**
 * GlobalSOSButton - Shown only to PHW users.
 * Broadcasts an emergency alert to all connected doctors/specialists.
 * Does NOT require a case - it is a standalone global alert.
 */
const GlobalSOSButton = () => {
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState('');
    const [confirmOpen, setConfirmOpen] = useState(false);

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const role = (user.role || '').toLowerCase();

    // Only render for PHW users
    if (role !== 'phw') return null;

    const handleSOS = async () => {
        setLoading(true);
        setError('');
        try {
            const token = localStorage.getItem('token');
            await axios.post(`${API}/sos/global`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSent(true);
            setConfirmOpen(false);
            // Reset after 10s so they can re-trigger if needed
            setTimeout(() => setSent(false), 10000);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to send SOS');
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            {/* Floating SOS Button */}
            <div className="fixed bottom-8 right-8 z-[100] flex flex-col items-end gap-3">
                {error && (
                    <div className="bg-red-900/80 border border-red-500/30 text-red-300 text-xs px-4 py-2 rounded-xl">
                        {error}
                    </div>
                )}

                {sent ? (
                    <div className="flex items-center gap-3 bg-emerald-900/80 border border-emerald-500/30 px-5 py-3 rounded-2xl shadow-2xl animate-in fade-in duration-300">
                        <span className="text-2xl">✅</span>
                        <div>
                            <p className="text-emerald-400 font-black text-sm uppercase tracking-widest">SOS Broadcasted!</p>
                            <p className="text-emerald-300/70 text-xs">Doctors have been alerted</p>
                        </div>
                    </div>
                ) : (
                    <button
                        onClick={() => setConfirmOpen(true)}
                        className="w-20 h-20 bg-red-600 hover:bg-red-500 active:scale-95 rounded-full flex flex-col items-center justify-center shadow-[0_0_30px_rgba(220,38,38,0.6)] transition-all duration-200 animate-pulse border-4 border-red-400/30"
                        title="Send Global Emergency Alert"
                    >
                        <span className="text-3xl">🚨</span>
                        <span className="text-white text-[9px] font-black tracking-widest uppercase">SOS</span>
                    </button>
                )}
            </div>

            {/* Confirmation Modal */}
            {confirmOpen && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-slate-900 border-2 border-red-600/40 rounded-3xl p-8 max-w-sm w-full mx-4 shadow-[0_0_60px_rgba(220,38,38,0.3)]">
                        <div className="flex flex-col items-center text-center gap-4">
                            <div className="w-20 h-20 bg-red-600/20 rounded-full flex items-center justify-center text-5xl border-2 border-red-600/30">
                                🚨
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-white uppercase tracking-tight">Send Global SOS?</h2>
                                <p className="text-gray-400 text-sm mt-2 leading-relaxed">
                                    This will immediately alert <span className="text-white font-semibold">all available doctors</span> with your contact and clinic information.
                                </p>
                            </div>

                            <div className="w-full bg-white/5 rounded-2xl p-4 text-left space-y-1.5 border border-white/10">
                                <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mb-2">Your info doctors will see</p>
                                <div className="flex items-center gap-2 text-sm text-gray-300">
                                    <span>👤</span>
                                    <span>{user.username}</span>
                                </div>
                                {user.clinicName && (
                                    <div className="flex items-center gap-2 text-sm text-gray-300">
                                        <span>🏥</span>
                                        <span>{user.clinicName}</span>
                                    </div>
                                )}
                                {user.contactInfo?.phone && (
                                    <div className="flex items-center gap-2 text-sm text-gray-300">
                                        <span>📞</span>
                                        <span>{user.contactInfo.phone}</span>
                                    </div>
                                )}
                                {user.contactInfo?.address && (
                                    <div className="flex items-center gap-2 text-sm text-gray-300">
                                        <span>📍</span>
                                        <span>{user.contactInfo.address}</span>
                                    </div>
                                )}
                            </div>

                            <div className="flex gap-3 w-full">
                                <button
                                    onClick={() => setConfirmOpen(false)}
                                    className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-400 rounded-xl font-semibold transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSOS}
                                    disabled={loading}
                                    className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black uppercase tracking-wider transition-all disabled:opacity-50 active:scale-95 shadow-lg"
                                >
                                    {loading ? '⏳ Sending...' : '🚨 SEND SOS'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default GlobalSOSButton;

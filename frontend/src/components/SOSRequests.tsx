import axios from 'axios';
import { useSocket } from '../context/SocketContext';
import { useNavigate } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

interface SOSAlert {
    id: string;
    caseId: string | null;
    phwId: string | null;
    message: string;
    timestamp: Date;
    phw: {
        name: string;
        clinic: string;
        phone: string;
        address: string;
        email: string;
    };
    status: 'active' | 'accepted' | 'dismissed';
}

const SOSRequests = () => {
    const { alerts, acceptEmergency, dismissSOS, clearSOS } = useSocket();
    const navigate = useNavigate();

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const role = (user.role || '').toLowerCase();
    const isClinician = role === 'doctor' || role === 'specialist';

    const openChat = async (alert: SOSAlert) => {
        if (alert.phwId) {
            navigate(`/direct-chat/${alert.phwId}`);
            return;
        }
        // Fallback: look up PHW by email
        if (alert.phw?.email) {
            try {
                const token = localStorage.getItem('token');
                const res = await axios.post(`${API}/direct-chat/lookup`, { email: alert.phw.email }, {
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

    const handleAccept = (alert: SOSAlert) => {
        acceptEmergency(alert.caseId, alert.phwId || undefined);
        openChat(alert);
    };

    const handleDismiss = (id: string) => {
        dismissSOS(id);
    };

    const handleClear = (id: string) => {
        clearSOS(id);
    };

    const activeAlerts = alerts.filter(a => a.status === 'active');
    const handledAlerts = alerts.filter(a => a.status !== 'active');

    if (!isClinician) {
        return (
            <div className="max-w-4xl mx-auto px-4 py-16 text-center">
                <span className="text-5xl">🔒</span>
                <h2 className="text-2xl font-bold text-white mt-4">Access Restricted</h2>
                <p className="text-gray-400 mt-2">This page is only available to clinicians (doctors and specialists).</p>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto px-4 py-8">
            {/* Page Header */}
            <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-red-600/20 border border-red-600/30 rounded-2xl flex items-center justify-center text-2xl">
                        🚨
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-white uppercase tracking-tight">SOS Requests</h1>
                        <p className="text-gray-400 text-sm">Incoming global emergency alerts from PHW field workers</p>
                    </div>
                </div>

                {/* Live indicator */}
                <div className="flex items-center gap-2 px-3 py-1.5 bg-red-600/10 border border-red-600/20 rounded-full">
                    <div className={`w-2 h-2 rounded-full ${activeAlerts.length > 0 ? 'bg-red-500 animate-pulse' : 'bg-gray-500'}`}></div>
                    <span className="text-xs font-bold text-red-400 uppercase tracking-widest">
                        {activeAlerts.length > 0 ? `${activeAlerts.length} ACTIVE` : 'MONITORING'}
                    </span>
                </div>
            </div>

            {/* Active Alerts */}
            {activeAlerts.length === 0 && handledAlerts.length === 0 ? (
                <div className="text-center py-24 bg-white/[0.02] border border-white/5 rounded-3xl">
                    <div className="text-6xl mb-4 opacity-30">📡</div>
                    <h3 className="text-xl font-bold text-gray-500">No SOS Alerts</h3>
                    <p className="text-gray-600 text-sm mt-2 max-w-xs mx-auto">
                        You're monitoring in real-time. New emergency requests from PHW workers will appear here instantly.
                    </p>
                </div>
            ) : null}

            {activeAlerts.length > 0 && (
                <div className="space-y-4 mb-8">
                    <h2 className="text-xs font-bold text-red-400 uppercase tracking-widest flex items-center gap-2">
                        <span className="animate-pulse">🔴</span> Active Emergency Alerts
                    </h2>
                    {activeAlerts.map(alert => (
                        <SOSCard
                            key={alert.id}
                            alert={alert}
                            onAccept={() => handleAccept(alert)}
                            onDismiss={() => handleDismiss(alert.id)}
                            onOpenChat={() => openChat(alert)}
                        />
                    ))}
                </div>
            )}

            {/* Handled Alerts */}
            {handledAlerts.length > 0 && (
                <div className="space-y-3">
                    <h2 className="text-xs font-bold text-gray-500 uppercase tracking-widest">History</h2>
                    {handledAlerts.map(alert => (
                        <SOSCard
                            key={alert.id}
                            alert={alert}
                            onClear={() => handleClear(alert.id)}
                            onOpenChat={() => openChat(alert)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

interface SOSCardProps {
    alert: SOSAlert;
    onAccept?: () => void;
    onDismiss?: () => void;
    onClear?: () => void;
    onOpenChat?: () => void;
}

const SOSCard = ({ alert, onAccept, onDismiss, onClear, onOpenChat }: SOSCardProps) => {
    const isActive = alert.status === 'active';
    const isAccepted = alert.status === 'accepted';

    return (
        <div className={`rounded-2xl border p-6 transition-all ${isActive
            ? 'bg-red-950/20 border-red-600/30 shadow-lg shadow-red-600/10'
            : isAccepted
                ? 'bg-emerald-950/10 border-emerald-600/20 opacity-70'
                : 'bg-white/[0.02] border-white/5 opacity-50'
            }`}>
            <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4 flex-1">
                    {/* Status Icon */}
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl shrink-0 ${isActive ? 'bg-red-600/20 border border-red-600/30' :
                        isAccepted ? 'bg-emerald-600/20 border border-emerald-600/30' :
                            'bg-white/5 border border-white/10'
                        }`}>
                        {isActive ? '🚨' : isAccepted ? '✅' : '🔕'}
                    </div>

                    <div className="flex-1 min-w-0">
                        {/* PHW Name & Time */}
                        <div className="flex items-center gap-3 flex-wrap mb-3">
                            <h3 className="text-white font-black text-lg leading-tight">
                                {alert.phw?.name || 'Unknown PHW'}
                            </h3>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${isActive ? 'bg-red-600/20 text-red-400' :
                                isAccepted ? 'bg-emerald-600/20 text-emerald-400' :
                                    'bg-white/5 text-gray-500'
                                }`}>
                                {alert.status}
                            </span>
                            <span className="text-gray-600 text-xs ml-auto">
                                {new Date(alert.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                {' · '}
                                {new Date(alert.timestamp).toLocaleDateString('en-IN')}
                            </span>
                        </div>

                        {/* PHW Info Grid */}
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            {alert.phw?.clinic && (
                                <div className="flex items-start gap-2">
                                    <span className="text-base shrink-0 mt-0.5">🏥</span>
                                    <div>
                                        <p className="text-[9px] text-gray-500 uppercase tracking-widest">Clinic</p>
                                        <p className="text-white text-sm font-semibold leading-snug">{alert.phw.clinic}</p>
                                    </div>
                                </div>
                            )}
                            {alert.phw?.address && (
                                <div className="flex items-start gap-2">
                                    <span className="text-base shrink-0 mt-0.5">📍</span>
                                    <div>
                                        <p className="text-[9px] text-gray-500 uppercase tracking-widest">Location</p>
                                        <p className="text-gray-300 text-sm leading-snug">{alert.phw.address}</p>
                                    </div>
                                </div>
                            )}
                            {alert.phw?.email && (
                                <div className="flex items-start gap-2">
                                    <span className="text-base shrink-0 mt-0.5">📧</span>
                                    <div>
                                        <p className="text-[9px] text-gray-500 uppercase tracking-widest">Email</p>
                                        <p className="text-gray-300 text-xs leading-snug break-all">{alert.phw.email}</p>
                                    </div>
                                </div>
                            )}
                            {alert.phw?.phone && (
                                <div className="flex items-start gap-2">
                                    <span className="text-base shrink-0 mt-0.5">📞</span>
                                    <div>
                                        <p className="text-[9px] text-gray-500 uppercase tracking-widest">Phone</p>
                                        <a href={`tel:${alert.phw.phone}`} className="text-emerald-400 font-bold text-sm hover:underline">
                                            {alert.phw.phone}
                                        </a>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Action Buttons - Active */}
                        {isActive && (
                            <div className="flex flex-wrap gap-3">
                                <button
                                    onClick={onAccept}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black text-sm uppercase tracking-wider transition-all active:scale-95 shadow-lg"
                                >
                                    <span>🚑</span> Accept & Respond
                                </button>
                                <button
                                    onClick={onOpenChat}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/30 text-cyan-400 rounded-xl font-bold text-sm transition-all"
                                >
                                    <span>💬</span> Chat with PHW
                                </button>
                                {alert.phw?.phone && (
                                    <a
                                        href={`tel:${alert.phw.phone}`}
                                        className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-400 rounded-xl font-bold text-sm transition-all"
                                    >
                                        <span>📞</span> Call PHW
                                    </a>
                                )}
                                <button
                                    onClick={onDismiss}
                                    className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-gray-400 rounded-xl font-medium text-sm transition-all ml-auto"
                                >
                                    Dismiss
                                </button>
                            </div>
                        )}

                        {/* Accepted — still show chat option */}
                        {isAccepted && (
                            <button
                                onClick={onOpenChat}
                                className="flex items-center gap-2 px-4 py-2 bg-cyan-600/10 hover:bg-cyan-600/20 border border-cyan-500/20 text-cyan-400 rounded-xl text-sm font-bold transition-all mt-2"
                            >
                                <span>💬</span> Continue Chat with PHW
                            </button>
                        )}

                        {/* Clear button for handled */}
                        {!isActive && (
                            <button
                                onClick={onClear}
                                className="text-xs text-gray-600 hover:text-gray-400 transition-all"
                            >
                                Remove from history
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SOSRequests;

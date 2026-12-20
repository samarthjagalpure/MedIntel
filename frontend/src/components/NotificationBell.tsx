import { useEffect, useState } from 'react';
import axios from 'axios';

const API = `${import.meta.env.VITE_API_URL}/api`;

const NotificationBell = () => {
    const [notifications, setNotifications] = useState<any[]>([]);
    const [unread, setUnread] = useState(0);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        fetchNotifications();
        const iv = setInterval(fetchNotifications, 10000);
        return () => clearInterval(iv);
    }, []);

    const fetchNotifications = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) return;
            const res = await axios.get(`${API}/notifications`, {
                headers: { Authorization: `Bearer ${token}` },
                params: { limit: 10 }
            });
            setNotifications(res.data.notifications || []);
            setUnread(res.data.unreadCount || 0);
        } catch { }
    };

    const markRead = async (id: string) => {
        try {
            const token = localStorage.getItem('token');
            await axios.put(`${API}/notifications/${id}/read`, {}, { headers: { Authorization: `Bearer ${token}` } });
            fetchNotifications();
        } catch { }
    };

    const markAllRead = async () => {
        try {
            const token = localStorage.getItem('token');
            await axios.put(`${API}/notifications/read-all`, {}, { headers: { Authorization: `Bearer ${token}` } });
            fetchNotifications();
        } catch { }
    };

    const typeIcon = (type: string) => {
        switch (type) {
            case 'case_assigned': return '📋';
            case 'opinion_submitted': return '🩺';
            case 'status_changed': return '🔄';
            case 'message_received': return '💬';
            case 'emergency_alert': return '🚨';
            default: return '🔔';
        }
    };

    return (
        <div className="relative">
            <button onClick={() => setOpen(!open)} className="relative p-2 text-gray-300 hover:text-white transition">
                <span className="text-xl">🔔</span>
                {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-xs flex items-center justify-center rounded-full font-bold animate-pulse">
                        {unread > 9 ? '9+' : unread}
                    </span>
                )}
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-800/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden">
                    <div className="flex justify-between items-center px-4 py-3 border-b border-white/10">
                        <span className="text-white font-semibold text-sm">Notifications</span>
                        {unread > 0 && (
                            <button onClick={markAllRead} className="text-xs text-cyan-400 hover:text-cyan-300">Mark all read</button>
                        )}
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                        {notifications.length === 0 ? (
                            <p className="text-gray-500 text-sm p-6 text-center">No notifications</p>
                        ) : (
                            notifications.map(n => (
                                <div key={n._id} onClick={() => !n.isRead && markRead(n._id)}
                                    className={`px-4 py-3 hover:bg-white/5 transition cursor-pointer border-b border-white/5 ${!n.isRead ? 'bg-cyan-500/5' : ''}`}>
                                    <div className="flex items-start gap-2">
                                        <span className="text-sm mt-0.5">{typeIcon(n.type)}</span>
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-sm ${n.isRead ? 'text-gray-400' : 'text-white'}`}>{n.message}</p>
                                            <p className="text-gray-600 text-xs mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                                        </div>
                                        {!n.isRead && <span className="w-2 h-2 bg-cyan-400 rounded-full mt-1.5 flex-shrink-0"></span>}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {/* Click-away overlay */}
            {open && <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}></div>}
        </div>
    );
};

export default NotificationBell;

import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import VoiceRecorder from './telemedicine/VoiceRecorder';
import VoiceMessage from './telemedicine/VoiceMessage';

const API = `${import.meta.env.VITE_API_URL}/api`;

interface ChatPanelProps {
    caseId: string;
    height?: string;
}

const ChatPanel = ({ caseId, height = "h-80" }: ChatPanelProps) => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [messages, setMessages] = useState<any[]>([]);
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);
    const [showRecorder, setShowRecorder] = useState(false);

    // Get user info safely
    let userId = "";
    let userRole = "phw";
    try {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        userId = user.id || user._id || "";
        userRole = user.role || 'phw';
    } catch (e) {
        console.error("[ChatPanel] LocalStorage parse error:", e);
    }

    useEffect(() => {
        if (!caseId || caseId === "undefined") return;
        fetchMessages();
        const iv = setInterval(fetchMessages, 5000);
        return () => clearInterval(iv);
    }, [caseId]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const fetchMessages = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API}/cases/${caseId}/messages`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setMessages(res.data);
            setError(false);
        } catch (err) {
            console.error('[ChatPanel] Fetch failed:', err);
            setError(true);
        }
    };

    const send = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!text.trim()) return;
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            await axios.post(`${API}/cases/${caseId}/messages`,
                { message: text, messageType: 'text' },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setText('');
            await fetchMessages();
        } catch (err) {
            console.error('[ChatPanel] Send failed:', err);
            alert("Failed to send message. Please check connection.");
        } finally {
            setLoading(false);
        }
    };

    const handleVoiceSend = async (blob: Blob) => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');

            // 1. Upload to voice-specific endpoint
            const formData = new FormData();
            formData.append('voice_note', blob, 'voice_note.webm');
            const uploadRes = await axios.post(`${API}/chat/upload-voice`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });

            // 2. Save message with voiceUrl
            await axios.post(`${API}/cases/${caseId}/messages`, {
                messageType: 'voice',
                voiceUrl: uploadRes.data.voiceUrl
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            setShowRecorder(false);
            await fetchMessages();
        } catch (err: any) {
            console.error('[ChatPanel] Voice send failed:', err);
            const errorMsg = err.response?.data?.message || err.message || 'Unknown error';
            alert(`Failed to send voice note: ${errorMsg}`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={`bg-white/5 border border-white/10 rounded-2xl flex flex-col ${height} overflow-hidden`}>
            <div className="px-4 py-3 border-b border-white/10 flex justify-between items-center bg-white/5">
                <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-cyan-400">💬 Case Chat</h3>
                    {error && <span className="text-[10px] bg-red-500/20 text-red-400 px-1.5 rounded">Offline</span>}
                </div>
                <button onClick={fetchMessages} className="text-[10px] text-gray-500 hover:text-cyan-400 transition uppercase tracking-widest">
                    Refresh
                </button>
            </div>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center opacity-30">
                        <span className="text-2xl mb-1">💬</span>
                        <p className="text-xs">No clinical notes yet</p>
                    </div>
                )}
                {messages.map((m: any, i: number) => {
                    // Compare ID if possible, fallback to role for visual consistency
                    const senderIdStr = m.senderId?._id || m.senderId;
                    const isMe = senderIdStr === userId || (userRole === m.senderRole && m.senderRole !== 'admin');
                    const isSpecialistSender = ['specialist', 'doctor'].includes(m.senderRole);

                    return (
                        <div key={m._id || i} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] px-4 py-3 rounded-2xl text-xs sm:text-sm shadow-lg ${isMe
                                ? (['specialist', 'doctor'].includes(userRole) ? 'bg-purple-600/40 text-white rounded-br-none' : 'bg-cyan-600/40 text-white rounded-br-none')
                                : (isSpecialistSender ? 'bg-purple-900/40 text-purple-100 rounded-bl-none border border-purple-500/20' : 'bg-slate-800 text-gray-100 rounded-bl-none border border-white/10')
                                }`}>
                                <div className="text-[10px] font-bold mb-1 opacity-70 flex justify-between gap-4">
                                    <span>{m.senderId?.username || 'User'}</span>
                                    <span className="font-normal opacity-50 uppercase">{m.senderRole || 'role'}</span>
                                </div>

                                {m.messageType === 'voice' && m.voiceUrl ? (
                                    <VoiceMessage
                                        url={m.voiceUrl}
                                        isMe={isMe}
                                        senderName={m.senderId?.username || 'User'}
                                        timestamp={m.createdAt}
                                    />
                                ) : (
                                    <p className="leading-relaxed whitespace-pre-wrap">{m.message}</p>
                                )}

                                <p className="text-[8px] opacity-40 mt-1 text-right">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="p-3 border-t border-white/10 bg-white/5 space-y-3">
                {showRecorder ? (
                    <VoiceRecorder
                        onSend={handleVoiceSend}
                        onCancel={() => setShowRecorder(false)}
                    />
                ) : (
                    <form onSubmit={send} className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setShowRecorder(true)}
                            className="w-10 h-10 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl flex items-center justify-center text-lg transition-all"
                            title="Record Voice Note"
                        >
                            🎤
                        </button>
                        <input
                            value={text}
                            onChange={e => setText(e.target.value)}
                            placeholder="Type a clinical note..."
                            className="flex-1 p-3 bg-slate-900/50 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 transition-all"
                        />
                        <button
                            type="submit"
                            disabled={loading || !text.trim()}
                            className={`px-5 py-2 rounded-xl text-sm font-bold transition-all ${['specialist', 'doctor'].includes(userRole)
                                ? 'bg-purple-500 hover:bg-purple-400 text-white shadow-lg shadow-purple-500/20'
                                : 'bg-cyan-500 hover:bg-cyan-400 text-white shadow-lg shadow-cyan-500/20'
                                } disabled:opacity-50`}
                        >
                            {loading ? '...' : 'Send'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ChatPanel;

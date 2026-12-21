import { useEffect, useState, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useSocket } from '../context/SocketContext';
import { WebRTCService } from '../services/WebRTCService';
import CallModal from './telemedicine/CallModal';
import VoiceRecorder from './telemedicine/VoiceRecorder';
import VoiceMessage from './telemedicine/VoiceMessage';

const API = `${import.meta.env.VITE_API_URL}/api`;

interface Message {
    id: string;
    senderId: string;
    senderName: string;
    senderRole: string;
    recipientId: string;
    messageType?: 'text' | 'voice';
    text?: string;
    voiceUrl?: string;
    timestamp: string;
}

interface ChatUser {
    _id: string;
    username: string;
    role: string;
    clinicName?: string;
    contactInfo?: { phone?: string; address?: string };
    email: string;
}

const DirectChat = () => {
    const { userId } = useParams<{ userId: string }>();
    const navigate = useNavigate();
    const { socket } = useSocket();
    const [messages, setMessages] = useState<Message[]>([]);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const [otherUser, setOtherUser] = useState<ChatUser | null>(null);
    const [loading, setLoading] = useState(true);
    const bottomRef = useRef<HTMLDivElement>(null);

    // --- Telemedicine State ---
    const [callModalOpen, setCallModalOpen] = useState(false);
    const [callType, setCallType] = useState<'audio' | 'video' | null>(null);
    const [isIncoming, setIsIncoming] = useState(false);
    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
    const [pendingOffer, setPendingOffer] = useState<any>(null);
    const [showRecorder, setShowRecorder] = useState(false);

    const me = JSON.parse(localStorage.getItem('user') || '{}');
    const token = localStorage.getItem('token');

    const webrtcService = useMemo(() => new WebRTCService(
        (stream) => setRemoteStream(stream),
        (candidate) => socket?.emit('ice_candidate', { targetUserId: userId, userId: me.id, candidate })
    ), [socket, userId, me.id]);

    // Load other user info + history
    useEffect(() => {
        if (!userId) return;
        const headers = { Authorization: `Bearer ${token}` };

        Promise.all([
            axios.get(`${API}/direct-chat/user/${userId}`, { headers }),
            axios.get(`${API}/direct-chat/history/${userId}`, { headers })
        ]).then(([userRes, histRes]) => {
            setOtherUser(userRes.data);
            setMessages(histRes.data);
        }).catch(console.error)
            .finally(() => setLoading(false));
    }, [userId]);

    // Listen for incoming direct messages and call events via socket
    useEffect(() => {
        if (!socket || !userId) return;

        const joinCall = () => socket.emit('join_call', { targetUserId: userId, userId: me.id });
        socket.on('connect', joinCall);
        if (socket.connected) joinCall();

        const handleDM = (msg: Message) => {
            if (
                (msg.senderId === userId && msg.recipientId === me.id) ||
                (msg.senderId === me.id && msg.recipientId === userId)
            ) {
                setMessages(prev => {
                    if (prev.some(m => m.id === msg.id)) return prev;
                    return [...prev, msg];
                });
            }
        };

        socket.on('direct_message', handleDM);

        socket.on('incoming_call', (data: { offer: any, callerId: string, callType: 'audio' | 'video' }) => {
            setPendingOffer(data.offer);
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
            setCallModalOpen(false);
            setLocalStream(null);
            setRemoteStream(null);
            setPendingOffer(null);
            setIsIncoming(false);
        });

        return () => {
            socket.off('direct_message', handleDM);
            socket.off('connect', joinCall);
            socket.off('incoming_call');
            socket.off('call_answered');
            socket.off('ice_candidate');
            socket.off('call_ended');
        };
    }, [socket, userId, me.id, webrtcService]);

    // Auto scroll to latest message
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleStartCall = async (type: 'audio' | 'video') => {
        if (!socket?.connected) { alert('Call server disconnected. Please retry.'); return; }
        try {
            setCallType(type);
            setIsIncoming(false);
            setCallModalOpen(true);

            const stream = await webrtcService.initLocalStream(type === 'video', true);
            setLocalStream(stream);

            const offer = await webrtcService.createOffer();
            socket?.emit('call_user', { targetUserId: userId, offer, callerId: me.id, callType: type });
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
            socket?.emit('answer_call', { targetUserId: userId, userId: me.id, answer });
            setPendingOffer(null);
        } catch (err) {
            console.error('Answer failed:', err);
            handleEndCall();
        }
    };

    const handleEndCall = () => {
        socket?.emit('end_call', { targetUserId: userId, userId: me.id });
        webrtcService.close();
        setCallModalOpen(false);
        setLocalStream(null);
        setRemoteStream(null);
        setPendingOffer(null);
        setIsIncoming(false);
    };

    const sendMessage = async () => {
        if (!text.trim() || sending) return;
        setSending(true);
        try {
            await axios.post(`${API}/direct-chat/send`, {
                recipientId: userId,
                text: text.trim()
            }, { headers: { Authorization: `Bearer ${token}` } });
            setText('');
        } catch (err) {
            console.error('Send failed:', err);
        } finally {
            setSending(false);
        }
    };

    const handleVoiceSend = async (blob: Blob) => {
        setSending(true);
        try {
            // 1. Upload to voice-specific endpoint
            const formData = new FormData();
            formData.append('voice_note', blob, 'voice_note.webm');
            const uploadRes = await axios.post(`${API}/chat/upload-voice`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });

            // 2. Emit message with voiceUrl
            await axios.post(`${API}/direct-chat/send`, {
                recipientId: userId,
                messageType: 'voice',
                voiceUrl: uploadRes.data.voiceUrl
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            setShowRecorder(false);
        } catch (err: any) {
            console.error('[DirectChat] Voice send failed:', err);
            const errorMsg = err.response?.data?.message || err.message || 'Unknown error';
            alert(`Failed to send voice note: ${errorMsg}`);
        } finally {
            setSending(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-[80vh]">
                <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto px-4 py-6 flex flex-col h-[calc(100vh-72px)]">
            {/* Header */}
            <div className="bg-slate-800/80 border border-white/10 rounded-2xl p-4 mb-4 flex items-center gap-4 shrink-0 backdrop-blur-xl">
                <button
                    onClick={() => navigate(-1)}
                    className="w-9 h-9 bg-white/5 hover:bg-white/10 rounded-xl flex items-center justify-center text-gray-400 transition-all shrink-0"
                >
                    ←
                </button>

                <div className="w-12 h-12 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-full flex items-center justify-center text-white font-black text-lg shrink-0">
                    {otherUser?.username?.[0]?.toUpperCase() || '?'}
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <h2 className="text-white font-bold truncate">{otherUser?.username}</h2>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${otherUser?.role === 'phw' ? 'bg-cyan-500/20 text-cyan-400' : 'bg-purple-500/20 text-purple-400'
                            }`}>
                            {otherUser?.role}
                        </span>
                    </div>
                    {otherUser?.clinicName && (
                        <p className="text-gray-400 text-xs truncate">🏥 {otherUser.clinicName}</p>
                    )}
                </div>

                {/* Emergency context badge */}
                <div className="flex items-center gap-2 px-3 py-1.5 bg-red-600/10 border border-red-600/20 rounded-full shrink-0">
                    <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                    <span className="text-xs font-bold text-red-400 uppercase tracking-widest">SOS CHAT</span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => handleStartCall('audio')}
                        className="w-10 h-10 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-400 transition-all shadow-sm active:scale-95"
                        title="Audio Call"
                    >
                        📞
                    </button>
                    <button
                        onClick={() => handleStartCall('video')}
                        className="w-10 h-10 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/20 rounded-xl flex items-center justify-center text-blue-400 transition-all shadow-sm active:scale-95"
                        title="Video Consult"
                    >
                        🎥
                    </button>
                </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto space-y-3 px-1 mb-4 scrollbar-thin scrollbar-thumb-white/10">
                {messages.length === 0 && (
                    <div className="text-center py-16">
                        <div className="text-4xl mb-3 opacity-30">💬</div>
                        <p className="text-gray-500 text-sm">No messages yet. Start the conversation.</p>
                        <p className="text-gray-600 text-xs mt-1">This is an emergency coordination channel.</p>
                    </div>
                )}

                {messages.map((msg) => {
                    const isMe = msg.senderId === me.id;
                    return (
                        <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[75%] ${isMe ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                                {!isMe && (
                                    <span className="text-[10px] text-gray-500 ml-1">{msg.senderName}</span>
                                )}
                                <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${isMe
                                    ? 'bg-cyan-600 text-white rounded-br-sm'
                                    : 'bg-slate-800 text-gray-100 border border-white/10 rounded-bl-sm'
                                    }`}>
                                    {msg.messageType === 'voice' && msg.voiceUrl ? (
                                        <VoiceMessage
                                            url={msg.voiceUrl}
                                            isMe={isMe}
                                            senderName={msg.senderName}
                                            timestamp={msg.timestamp}
                                        />
                                    ) : (
                                        msg.text
                                    )}
                                </div>
                                <span className="text-[10px] text-gray-600 mx-1">
                                    {new Date(msg.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                </span>
                            </div>
                        </div>
                    );
                })}
                <div ref={bottomRef} />
            </div>

            {/* Input Area */}
            <div className="bg-slate-800/80 border border-white/10 rounded-2xl p-3 flex flex-col gap-3 shrink-0 backdrop-blur-xl">
                {showRecorder ? (
                    <VoiceRecorder
                        onSend={handleVoiceSend}
                        onCancel={() => setShowRecorder(false)}
                    />
                ) : (
                    <div className="flex gap-3 items-end">
                        <button
                            type="button"
                            onClick={() => setShowRecorder(true)}
                            className="w-10 h-10 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl flex items-center justify-center text-lg transition-all"
                            title="Record Voice Note"
                        >
                            🎤
                        </button>
                        <textarea
                            value={text}
                            onChange={e => setText(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Type a message... (Enter to send)"
                            rows={1}
                            className="flex-1 bg-transparent text-white placeholder-gray-500 resize-none outline-none text-sm leading-relaxed max-h-32 overflow-y-auto py-2"
                            style={{ minHeight: '36px' }}
                            onInput={e => {
                                const el = e.currentTarget;
                                el.style.height = 'auto';
                                el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
                            }}
                        />
                        <button
                            onClick={sendMessage}
                            disabled={!text.trim() || sending}
                            className="w-10 h-10 bg-cyan-600 hover:bg-cyan-500 disabled:bg-white/10 disabled:text-gray-600 text-white rounded-xl flex items-center justify-center transition-all active:scale-95 shrink-0"
                        >
                            {sending ? (
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            ) : (
                                <svg className="w-4 h-4 rotate-90" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                                </svg>
                            )}
                        </button>
                    </div>
                )}
            </div>

            <CallModal
                isOpen={callModalOpen}
                onClose={() => setCallModalOpen(false)}
                callType={callType}
                isIncoming={isIncoming}
                callerName={isIncoming ? (otherUser?.username || 'User') : 'Connecting...'}
                onAnswer={handleAnswerCall}
                onEnd={handleEndCall}
                localStream={localStream}
                remoteStream={remoteStream}
            />
        </div>
    );
};

export default DirectChat;

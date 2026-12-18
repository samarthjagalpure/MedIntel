import React, { useState, useEffect, useRef } from 'react';
import VideoCall from './VideoCall';

interface CallModalProps {
    isOpen: boolean;
    onClose: () => void;
    callType: 'audio' | 'video' | null;
    isIncoming: boolean;
    callerName?: string;
    onAnswer: () => void;
    onEnd: () => void;
    localStream: MediaStream | null;
    remoteStream: MediaStream | null;
}

const CallModal: React.FC<CallModalProps> = ({
    isOpen,
    onClose,
    callType,
    isIncoming,
    callerName,
    onAnswer,
    onEnd,
    localStream,
    remoteStream
}) => {
    const [duration, setDuration] = useState(0);
    const audioRef = useRef<HTMLAudioElement>(null);

    useEffect(() => {
        let interval: any;
        if (isOpen && remoteStream) {
            interval = setInterval(() => {
                setDuration(prev => prev + 1);
            }, 1000);
        } else {
            setDuration(0);
        }
        return () => clearInterval(interval);
    }, [isOpen, remoteStream]);

    useEffect(() => {
        if (audioRef.current && remoteStream && callType === 'audio') {
            audioRef.current.srcObject = remoteStream;
        }
    }, [remoteStream, callType]);

    const formatDuration = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-xl p-4">
            <div className="bg-slate-900 border border-white/10 w-full max-w-5xl rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
                    <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl ${callType === 'video' ? 'bg-blue-600' : 'bg-emerald-600'}`}>
                            {callType === 'video' ? '🎥' : '📞'}
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-white">
                                {isIncoming ? `Incoming ${callType} Call` : `${callType === 'video' ? 'Video' : 'Audio'} Consultation`}
                            </h2>
                            <p className="text-gray-400 text-sm font-medium">
                                {remoteStream ? `Connected • ${formatDuration(duration)}` : isIncoming ? `From ${callerName}` : 'Ringing...'}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={() => { onEnd(); onClose(); }}
                        className="text-gray-500 hover:text-white transition text-2xl"
                    >
                        ✕
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 p-6 overflow-hidden">
                    {callType === 'video' ? (
                        <VideoCall localStream={localStream} remoteStream={remoteStream} />
                    ) : (
                        <div className="h-full min-h-[400px] flex flex-col items-center justify-center space-y-6">
                            <div className="relative">
                                <div className="w-32 h-32 bg-emerald-500/20 rounded-full flex items-center justify-center text-5xl animate-pulse">
                                    👨‍⚕️
                                </div>
                                {remoteStream && (
                                    <div className="absolute -bottom-2 -right-2 bg-emerald-500 w-8 h-8 rounded-full border-4 border-slate-900 flex items-center justify-center text-xs">
                                        ✅
                                    </div>
                                )}
                            </div>
                            <div className="text-center">
                                <p className="text-2xl font-bold text-white mb-1">{callerName || 'Specialist'}</p>
                                <p className="text-emerald-400 font-medium">
                                    {remoteStream ? 'Connected' : 'Calling...'}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Controls */}
                <div className="p-8 bg-black/20 border-t border-white/10 flex justify-center items-center gap-8">
                    {isIncoming && !remoteStream ? (
                        <>
                            <button
                                onClick={onAnswer}
                                className="w-16 h-16 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full flex items-center justify-center text-2xl transition shadow-lg hover:scale-110 active:scale-95"
                                title="Answer"
                            >
                                📞
                            </button>
                            <button
                                onClick={onEnd}
                                className="w-16 h-16 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center justify-center text-2xl transition shadow-lg hover:scale-110 active:scale-95"
                                title="Decline"
                            >
                                📞
                            </button>
                        </>
                    ) : (
                        <button
                            onClick={onEnd}
                            className="w-16 h-16 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center justify-center text-2xl transition shadow-lg hover:scale-110 active:scale-95 rotate-[135deg]"
                            title="End Call"
                        >
                            📞
                        </button>
                    )}
                </div>
            </div>
            {/* Hidden audio element for audio-only calls */}
            {callType === 'audio' && (
                <audio
                    ref={audioRef}
                    autoPlay
                    playsInline
                    className="hidden"
                />
            )}
        </div>
    );
};

export default CallModal;

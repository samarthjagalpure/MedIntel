import React, { useState, useRef, useEffect } from 'react';

interface VoiceRecorderProps {
    onSend: (blob: Blob, duration: number) => void;
    onCancel: () => void;
}

const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ onSend, onCancel }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const timerRef = useRef<any>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;

            const chunks: BlobPart[] = [];
            mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
            mediaRecorder.onstop = () => {
                const blob = new Blob(chunks, { type: 'audio/webm' });
                setAudioBlob(blob);
                setAudioUrl(URL.createObjectURL(blob));
            };

            mediaRecorder.start();
            setIsRecording(true);
            setRecordingTime(0);

            timerRef.current = setInterval(() => {
                setRecordingTime((prev) => prev + 1);
            }, 1000);
        } catch (err) {
            console.error('Mic access denied:', err);
            alert('Cannot access microphone. Please check permissions.');
            onCancel();
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (timerRef.current) clearInterval(timerRef.current);
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
            }
        }
    };

    const formatTime = (seconds: number) => {
        if (isNaN(seconds) || !isFinite(seconds)) return '00:00';
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const handleSend = async () => {
        if (audioBlob) {
            setIsSending(true);
            try {
                await onSend(audioBlob, recordingTime);
                handleCancel();
            } catch (err) {
                console.error('[VoiceRecorder] Send failed:', err);
                setIsSending(false);
            }
        }
    };

    const handleCancel = () => {
        if (isRecording) stopRecording();
        if (timerRef.current) clearInterval(timerRef.current);
        setAudioBlob(null);
        setAudioUrl(null);
        onCancel();
    };

    useEffect(() => {
        startRecording();
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
            }
        };
    }, []);

    return (
        <div className="flex items-center gap-3 bg-slate-800 border border-cyan-500/30 rounded-2xl px-4 py-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Recording Indicator */}
            <div className="flex items-center gap-2 flex-1">
                {isRecording ? (
                    <>
                        <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                        <span className="text-red-400 font-mono text-sm font-bold">{formatTime(recordingTime)}</span>
                        <div className="flex gap-1 h-4 items-center px-2">
                            {[...Array(8)].map((_, i) => (
                                <div key={i} className="w-1 bg-cyan-500/50 rounded-full animate-bounce" style={{ height: Math.random() * 100 + '%', animationDelay: `${i * 0.1}s` }} />
                            ))}
                        </div>
                    </>
                ) : (
                    <>
                        <span className="text-emerald-400 text-xs font-bold uppercase tracking-widest">Preview Ready</span>
                        {audioUrl && (
                            <audio src={audioUrl} controls className="h-8 w-40" />
                        )}
                    </>
                )}
            </div>

            {/* Controls */}
            <div className="flex gap-2">
                {isRecording ? (
                    <button
                        onClick={stopRecording}
                        className="w-10 h-10 bg-red-600/20 hover:bg-red-600/30 text-red-500 border border-red-500/20 rounded-xl flex items-center justify-center transition-all"
                        title="Stop Recording"
                    >
                        ⏹️
                    </button>
                ) : (
                    <button
                        onClick={handleSend}
                        disabled={isSending}
                        className={`w-10 h-10 ${isSending ? 'bg-gray-600' : 'bg-emerald-600 hover:bg-emerald-500'} text-white rounded-xl flex items-center justify-center transition-all shadow-lg shadow-emerald-600/20`}
                        title="Send Voice Note"
                    >
                        {isSending ? (
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : '🚀'}
                    </button>
                )}

                <button
                    onClick={handleCancel}
                    className="w-10 h-10 bg-white/5 hover:bg-white/10 text-gray-400 rounded-xl flex items-center justify-center transition-all"
                    title="Cancel"
                >
                    ✕
                </button>
            </div>
        </div>
    );
};

export default VoiceRecorder;

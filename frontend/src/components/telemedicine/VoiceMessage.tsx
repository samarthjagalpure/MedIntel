import React, { useState, useRef } from 'react';

interface VoiceMessageProps {
    url: string;
    senderName: string;
    isMe: boolean;
    timestamp: string;
}

const VoiceMessage: React.FC<VoiceMessageProps> = ({ url, isMe }) => {
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);
    const audioRef = useRef<HTMLAudioElement>(null);

    const togglePlay = () => {
        const audio = audioRef.current;
        if (!audio) return;

        if (isPlaying) {
            audio.pause();
        } else {
            // Seek to end workaround for missing WebM duration
            if (!isFinite(duration) || duration === 0) {
                audio.currentTime = 1e101;
                audio.ontimeupdate = () => {
                    audio.ontimeupdate = null;
                    audio.currentTime = 0;
                    setDuration(audio.duration);
                };
            }
            audio.play();
        }
        setIsPlaying(!isPlaying);
    };

    const handleTimeUpdate = () => {
        if (audioRef.current) {
            const current = audioRef.current.currentTime;
            const dur = audioRef.current.duration;
            if (dur) {
                setProgress((current / dur) * 100);
            }
        }
    };

    const handleLoadedMetadata = () => {
        if (audioRef.current) {
            setDuration(audioRef.current.duration);
        }
    };

    const handleEnded = () => {
        setIsPlaying(false);
        setProgress(0);
    };

    const formatTime = (time: number) => {
        if (isNaN(time) || !isFinite(time)) return '00:00';
        const mins = Math.floor(time / 60);
        const secs = Math.floor(time % 60);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className={`flex items-center gap-3 p-3 rounded-2xl min-w-[200px] ${isMe ? 'bg-cyan-700/50' : 'bg-slate-700/50'
            } border border-white/10`}>
            {/* Play/Pause Button */}
            <button
                onClick={togglePlay}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isMe ? 'bg-cyan-500 text-white' : 'bg-slate-600 text-cyan-400'
                    } hover:scale-105 active:scale-95 shadow-lg shadow-black/20`}
            >
                {isPlaying ? (
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                    </svg>
                ) : (
                    <svg className="w-5 h-5 ml-1" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                    </svg>
                )}
            </button>

            {/* Progress & Info */}
            <div className="flex-1 space-y-1.5">
                <div className="h-1.5 bg-white/10 rounded-full overflow-hidden relative">
                    <div
                        className={`absolute left-0 top-0 h-full transition-all duration-100 ${isMe ? 'bg-white' : 'bg-cyan-500'
                            }`}
                        style={{ width: `${progress}%` }}
                    />
                    {/* Visualizer bars placeholder */}
                    <div className="absolute inset-0 flex items-center justify-between px-1 pointer-events-none opacity-20">
                        {[...Array(20)].map((_, i) => (
                            <div key={i} className="w-[1px] bg-white rounded-full" style={{ height: (Math.sin(i) * 0.5 + 0.5) * 100 + '%' }} />
                        ))}
                    </div>
                </div>
                <div className="flex justify-between items-center text-[10px] font-bold tracking-tight opacity-70">
                    <span className="text-white">{formatTime(audioRef.current?.currentTime || 0)}</span>
                    <span className="text-white">{formatTime(duration)}</span>
                </div>
            </div>

            <audio
                ref={audioRef}
                src={url}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onEnded={handleEnded}
                className="hidden"
            />
        </div>
    );
};

export default VoiceMessage;

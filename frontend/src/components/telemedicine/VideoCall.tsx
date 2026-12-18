import React, { useEffect, useRef } from 'react';

interface VideoCallProps {
    localStream: MediaStream | null;
    remoteStream: MediaStream | null;
}

const VideoCall: React.FC<VideoCallProps> = ({ localStream, remoteStream }) => {
    const localVideoRef = useRef<HTMLVideoElement>(null);
    const remoteVideoRef = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        if (localVideoRef.current && localStream) {
            localVideoRef.current.srcObject = localStream;
        }
    }, [localStream]);

    useEffect(() => {
        if (remoteVideoRef.current && remoteStream) {
            remoteVideoRef.current.srcObject = remoteStream;
        }
    }, [remoteStream]);

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-full min-h-[400px]">
            <div className="relative bg-slate-800 rounded-2xl overflow-hidden shadow-inner border border-white/10 group">
                <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover mirror"
                />
                <div className="absolute bottom-4 left-4 px-3 py-1 bg-black/50 backdrop-blur-md rounded-lg text-xs text-white border border-white/10 font-medium">
                    You (PHW)
                </div>
            </div>
            <div className="relative bg-slate-800 rounded-2xl overflow-hidden shadow-inner border border-white/10 group">
                {remoteStream ? (
                    <video
                        ref={remoteVideoRef}
                        autoPlay
                        playsInline
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center space-y-4">
                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center animate-pulse">
                            <span className="text-3xl text-blue-400">👨‍⚕️</span>
                        </div>
                        <p className="text-gray-400 text-sm font-medium animate-pulse">Waiting for doctor to join...</p>
                    </div>
                )}
                <div className="absolute bottom-4 left-4 px-3 py-1 bg-black/50 backdrop-blur-md rounded-lg text-xs text-white border border-white/10 font-medium">
                    Specialist Doctor
                </div>
            </div>
        </div>
    );
};

export default VideoCall;

import React from 'react';

interface CallButtonProps {
    onStartCall: (type: 'audio' | 'video') => void;
    isDoctorAssigned: boolean;
}

const CallButton: React.FC<CallButtonProps> = ({ onStartCall, isDoctorAssigned }) => {
    if (!isDoctorAssigned) return null;

    return (
        <div className="flex gap-4 mt-6">
            <button
                onClick={() => onStartCall('audio')}
                className="flex-1 py-3 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition shadow-lg flex items-center justify-center gap-2"
            >
                📞 Call Doctor
            </button>
            <button
                onClick={() => onStartCall('video')}
                className="flex-1 py-3 px-6 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition shadow-lg flex items-center justify-center gap-2"
            >
                🎥 Video Consult
            </button>
        </div>
    );
};

export default CallButton;

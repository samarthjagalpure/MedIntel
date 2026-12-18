import React, { useState } from 'react';
import { Mic, Globe, X } from 'lucide-react';

interface VoiceEntryButtonProps {
    onStart: (lang: string) => void;
    isActive: boolean;
}

const LANGUAGES = [
    { code: 'en-US', name: 'English', icon: '🇺🇸' },
    { code: 'hi-IN', name: 'Hindi', icon: '🇮🇳' },
    { code: 'ta-IN', name: 'Tamil', icon: '🇮🇳' },
    { code: 'te-IN', name: 'Telugu', icon: '🇮🇳' }
];

export const VoiceEntryButton: React.FC<VoiceEntryButtonProps> = ({ onStart, isActive }) => {
    const [selectedLang, setSelectedLang] = useState('en-US');
    const [showMenu, setShowMenu] = useState(false);

    return (
        <div className="relative inline-block text-left">
            <div className="flex items-center gap-2">
                <button
                    onClick={() => setShowMenu(!showMenu)}
                    className="p-3 bg-white/5 border border-white/10 rounded-xl text-white hover:bg-white/10 transition flex items-center gap-2"
                    title="Change language"
                >
                    <Globe className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-medium">{LANGUAGES.find(l => l.code === selectedLang)?.icon}</span>
                </button>

                <button
                    type="button"
                    onClick={() => onStart(selectedLang)}
                    disabled={isActive}
                    className={`px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg ${isActive
                        ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                        : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-cyan-500/25'
                        }`}
                >
                    <Mic className={`w-5 h-5 ${isActive ? 'animate-pulse' : ''}`} />
                    {isActive ? 'Listening...' : 'Voice Entry Mode'}
                </button>
            </div>

            {showMenu && (
                <>
                    <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowMenu(false)}
                    />
                    <div className="absolute right-0 top-full mt-2 w-48 bg-slate-900 border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden">
                        <div className="p-2 border-b border-white/5 flex justify-between items-center bg-white/5">
                            <span className="text-[10px] uppercase tracking-wider text-gray-500 font-bold px-2">Select Language</span>
                            <button onClick={() => setShowMenu(false)}><X className="w-3 h-3 text-gray-500" /></button>
                        </div>
                        {LANGUAGES.map((lang) => (
                            <button
                                key={lang.code}
                                onClick={() => {
                                    setSelectedLang(lang.code);
                                    setShowMenu(false);
                                }}
                                className={`w-full text-left px-4 py-3 text-sm flex items-center gap-3 hover:bg-white/5 transition ${selectedLang === lang.code ? 'text-cyan-400 bg-cyan-500/10' : 'text-gray-300'
                                    }`}
                            >
                                <span>{lang.icon}</span>
                                {lang.name}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

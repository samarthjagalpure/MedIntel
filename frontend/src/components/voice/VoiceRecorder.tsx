import React, { useState, useEffect } from 'react';
import { Mic, MicOff, X, Loader2 } from 'lucide-react';
import { VoiceProcessor, ExtractedData } from '../../services/VoiceProcessor';

interface VoiceRecorderProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (data: ExtractedData) => void;
    language: string;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ isOpen, onClose, onConfirm, language }) => {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [interimTranscript, setInterimTranscript] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [extractedPreview, setExtractedPreview] = useState<ExtractedData | null>(null);

    // Web Speech API initialization
    const [recognition, setRecognition] = useState<any>(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
            if (SpeechRecognition) {
                const reco = new SpeechRecognition();
                reco.continuous = true;
                reco.interimResults = true;
                reco.lang = language;

                reco.onresult = (event: any) => {
                    let final = '';
                    let interim = '';
                    for (let i = event.resultIndex; i < event.results.length; ++i) {
                        if (event.results[i].isFinal) {
                            final += event.results[i][0].transcript;
                        } else {
                            interim += event.results[i][0].transcript;
                        }
                    }
                    setTranscript(prev => prev + ' ' + final);
                    setInterimTranscript(interim);
                };

                reco.onerror = (event: any) => {
                    console.error('Speech recognition error', event.error);
                    if (event.error === 'not-allowed') {
                        setError('Microphone permission required');
                    } else {
                        setError(`Error: ${event.error}`);
                    }
                    setIsListening(false);
                };

                reco.onend = () => {
                    setIsListening(false);
                };

                setRecognition(reco);
            } else {
                setError('Speech Recognition not supported in this browser');
            }
        }
    }, [language]);

    const toggleListening = () => {
        if (!recognition) return;

        if (isListening) {
            recognition.stop();
        } else {
            setTranscript('');
            setInterimTranscript('');
            setError(null);
            try {
                recognition.start();
                setIsListening(true);
            } catch (e) {
                console.error('Failed to start recognition', e);
            }
        }
    };

    useEffect(() => {
        if (transcript) {
            setExtractedPreview(VoiceProcessor.processTranscript(transcript));
        }
    }, [transcript]);

    const handleConfirm = () => {
        if (extractedPreview) {
            onConfirm(extractedPreview);
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <div className="w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/5">
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${isListening ? 'bg-red-500/20 text-red-500' : 'bg-cyan-500/20 text-cyan-500'}`}>
                            <Mic className={`w-5 h-5 ${isListening ? 'animate-pulse' : ''}`} />
                        </div>
                        <div>
                            <h3 className="text-white font-bold">Clinical Voice Entry</h3>
                            <p className="text-gray-400 text-xs">{isListening ? 'Listening for vitals and symptoms...' : 'Ready to record'}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-gray-500 hover:text-white transition">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-8 flex-1 flex flex-col gap-6">
                    {error ? (
                        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm flex items-center gap-3">
                            <X className="w-5 h-5" />
                            {error}
                        </div>
                    ) : (
                        <div className="relative min-h-[120px] p-6 bg-white/5 border border-white/10 rounded-2xl">
                            {!transcript && !interimTranscript && !isListening && (
                                <p className="text-gray-500 italic text-center text-sm py-4">Click the mic and describe the patient's condition...</p>
                            )}
                            <p className="text-white text-lg leading-relaxed">
                                {transcript}
                                <span className="text-gray-500">{interimTranscript}</span>
                            </p>
                            {isListening && (
                                <div className="absolute top-2 right-2">
                                    <Loader2 className="w-4 h-4 text-cyan-500 animate-spin" />
                                </div>
                            )}
                        </div>
                    )}

                    {/* Extraction Preview */}
                    {transcript && extractedPreview && (
                        <div className="space-y-3">
                            <h4 className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Detected Data</h4>
                            <div className="grid grid-cols-2 gap-2">
                                {extractedPreview.age && <Badge label="Age" value={extractedPreview.age} />}
                                {extractedPreview.gender && <Badge label="Gender" value={extractedPreview.gender} />}
                                {extractedPreview.bloodPressure && <Badge label="BP" value={extractedPreview.bloodPressure} />}
                                {extractedPreview.heartRate && <Badge label="HR" value={extractedPreview.heartRate} />}
                                {extractedPreview.temperature && <Badge label="Temp" value={extractedPreview.temperature} />}
                                {extractedPreview.spO2 && <Badge label="SpO2" value={extractedPreview.spO2} />}
                            </div>
                            {extractedPreview.symptoms && (
                                <div className="flex flex-wrap gap-1">
                                    {extractedPreview.symptoms.map(s => <span key={s} className="px-2 py-1 bg-cyan-500/10 text-cyan-400 text-[10px] rounded-md border border-cyan-500/20">#{s}</span>)}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Controls */}
                    <div className="flex items-center justify-center gap-6 pt-4">
                        <button
                            onClick={toggleListening}
                            className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${isListening
                                ? 'bg-red-500 text-white shadow-xl shadow-red-500/40'
                                : 'bg-white text-slate-900 shadow-xl'
                                }`}
                        >
                            {isListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
                        </button>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-6 bg-white/5 border-t border-white/5 flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 text-white font-bold bg-white/5 hover:bg-white/10 rounded-2xl border border-white/10 transition"
                    >
                        Cancel
                    </button>
                    <button
                        disabled={!transcript}
                        onClick={handleConfirm}
                        className="flex-1 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold rounded-2xl shadow-lg shadow-cyan-500/25 disabled:opacity-50 transition"
                    >
                        Confirm & Autofill
                    </button>
                </div>
            </div>
        </div>
    );
};

const Badge = ({ label, value }: { label: string; value: string }) => (
    <div className="flex items-center justify-between p-2 bg-white/5 rounded-xl border border-white/5">
        <span className="text-[10px] text-gray-400">{label}</span>
        <span className="text-xs text-white font-bold">{value}</span>
    </div>
);

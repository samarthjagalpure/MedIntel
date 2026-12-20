import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';

const API = `${import.meta.env.VITE_API_URL}/api`;

interface Document {
    filename: string;
    ocrText: string;
    ipfsHash: string;
    uploadDate: string;
}

interface Patient {
    _id: string;
    name: string;
    age: number;
    gender: string;
    contact: string;
    symptoms: string[];
    history: string[];
    vitals: { bloodPressure: string; heartRate: number; temperature: number; spO2: number };
    riskLevel: string;
    riskScore: number;
    aiSummary: string;
    documents: Document[];
    createdAt: string;
}

const PatientDetail = () => {
    const { id } = useParams();
    const [patient, setPatient] = useState<Patient | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [uploading, setUploading] = useState(false);
    const [ocrResult, setOcrResult] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => { fetchPatient(); }, [id]);

    const fetchPatient = async () => {
        setLoading(true);
        setError('');
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API}/patients/${id}`, { headers: { Authorization: `Bearer ${token}` } });
            setPatient(res.data);
        } catch (err: any) {
            console.error(err);
            setError(err.response?.data?.message || err.message || 'Failed to load patient data');
        } finally {
            setLoading(false);
        }
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
            const token = localStorage.getItem('token');
            const formData = new FormData();
            formData.append('document', file);
            const res = await axios.post(`${API}/patients/${id}/upload`, formData, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
            });
            setPatient(res.data);

            // Try OCR via AI service
            try {
                const ocrForm = new FormData();
                ocrForm.append('file', file);
                const ocrRes = await axios.post(`${import.meta.env.VITE_AI_SERVICE_URL}/api/ocr/extract`, ocrForm, { headers: { 'Content-Type': 'multipart/form-data' } });
                setOcrResult(ocrRes.data.text);
            } catch { setOcrResult('OCR service unavailable. Text will be extracted when service is online.'); }
        } catch (err) { console.error(err); alert('Upload failed'); }
        finally { setUploading(false); }
    };

    const getRiskStyle = (level: string) => {
        switch (level) {
            case 'Critical': return { color: 'text-red-400', bg: 'bg-red-500/20', border: 'border-red-500/30', gradient: 'from-red-600 to-red-800' };
            case 'Moderate': return { color: 'text-yellow-400', bg: 'bg-yellow-500/20', border: 'border-yellow-500/30', gradient: 'from-yellow-500 to-yellow-700' };
            default: return { color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/30', gradient: 'from-emerald-500 to-emerald-700' };
        }
    };

    if (loading) return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center">
            <div className="text-cyan-400 animate-pulse text-xl font-medium">🩺 Loading patient record...</div>
        </div>
    );

    if (error || !patient) return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex flex-col items-center justify-center text-center p-4">
            <div className="text-red-400 text-5xl mb-4">⚠️</div>
            <h2 className="text-2xl font-bold text-white mb-2">{error || 'Patient Record Not Found'}</h2>
            <p className="text-gray-400 max-w-md mb-6">{error ? 'There was a problem retrieving the data. Please check your connection or the patient ID.' : 'The requested patient profile does not exist or has been removed.'}</p>
            <button onClick={() => window.history.back()} className="px-6 py-2 bg-white/10 text-white rounded-xl hover:bg-white/20 transition">
                Go Back
            </button>
        </div>
    );

    const risk = getRiskStyle(patient.riskLevel);

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6">
            <div className="max-w-5xl mx-auto space-y-6">

                {/* Header */}
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8">
                    <div className="flex justify-between items-start">
                        <div>
                            <h1 className="text-3xl font-bold text-white">{patient.name}</h1>
                            <p className="text-gray-400 mt-1">{patient.age}y • {patient.gender} • {patient.contact}</p>
                            <p className="text-gray-500 text-sm mt-1">Registered: {new Date(patient.createdAt).toLocaleDateString()}</p>
                        </div>
                        <div className={`flex items-center gap-2 px-4 py-2 rounded-xl ${risk.bg} ${risk.color} border ${risk.border} text-lg font-bold`}>
                            <div className={`w-3 h-3 rounded-full ${patient.riskLevel === 'Critical' ? 'bg-red-500 animate-pulse' : patient.riskLevel === 'Moderate' ? 'bg-yellow-500' : 'bg-emerald-500'}`}></div>
                            {patient.riskLevel}
                        </div>
                    </div>

                    {/* AI Confidence */}
                    <div className="mt-6">
                        <div className="flex justify-between text-sm mb-2">
                            <span className="text-gray-400">AI Confidence Score</span>
                            <span className={risk.color}>{((patient.riskScore || 0) * 100).toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-white/5 rounded-full h-3">
                            <div className={`h-3 rounded-full bg-gradient-to-r ${risk.gradient} transition-all duration-700`}
                                style={{ width: `${(patient.riskScore || 0) * 100}%` }}></div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Vitals */}
                    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
                        <h2 className="text-lg font-semibold text-cyan-400 mb-4">📊 Vitals</h2>
                        <div className="grid grid-cols-2 gap-4">
                            {[
                                { label: 'Blood Pressure', value: patient.vitals?.bloodPressure || 'N/A', unit: 'mmHg' },
                                { label: 'Heart Rate', value: patient.vitals?.heartRate || 'N/A', unit: 'bpm' },
                                { label: 'Temperature', value: patient.vitals?.temperature || 'N/A', unit: '°F' },
                                { label: 'SpO2', value: patient.vitals?.spO2 || 'N/A', unit: '%' },
                            ].map(v => (
                                <div key={v.label} className="bg-white/5 rounded-xl p-4 border border-white/5">
                                    <p className="text-xs text-gray-500 mb-1">{v.label}</p>
                                    <p className="text-xl font-bold text-white">{v.value} <span className="text-xs text-gray-500">{v.unit}</span></p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Symptoms & History */}
                    <div className="space-y-6">
                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
                            <h2 className="text-lg font-semibold text-cyan-400 mb-3">🩺 Symptoms</h2>
                            <div className="flex flex-wrap gap-2">
                                {patient.symptoms?.map((s, i) => (
                                    <span key={i} className="px-3 py-1 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-300">{s}</span>
                                ))}
                                {(!patient.symptoms || patient.symptoms.length === 0) && <p className="text-gray-500 text-sm">No symptoms recorded</p>}
                            </div>
                        </div>
                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
                            <h2 className="text-lg font-semibold text-cyan-400 mb-3">📋 Medical History</h2>
                            <div className="flex flex-wrap gap-2">
                                {patient.history?.map((h, i) => (
                                    <span key={i} className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-lg text-sm text-blue-300">{h}</span>
                                ))}
                                {(!patient.history || patient.history.length === 0) && <p className="text-gray-500 text-sm">No history recorded</p>}
                            </div>
                        </div>
                    </div>
                </div>

                {/* AI Summary */}
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
                    <h2 className="text-lg font-semibold text-cyan-400 mb-3">🤖 AI Clinical Summary</h2>
                    <p className="text-gray-300 leading-relaxed">
                        {patient.aiSummary || `Patient ${patient.name}, ${patient.age} years old, presenting with ${patient.symptoms?.join(', ') || 'no reported symptoms'}. Risk assessment indicates ${patient.riskLevel} level with a confidence score of ${((patient.riskScore || 0) * 100).toFixed(1)}%. ${patient.history?.length ? `Medical history includes ${patient.history.join(', ')}.` : ''} ${patient.riskLevel === 'Critical' ? '⚠️ IMMEDIATE ATTENTION REQUIRED.' : ''}`}
                    </p>
                </div>

                {/* File Upload & OCR */}
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
                    <h2 className="text-lg font-semibold text-cyan-400 mb-4">📄 Documents & OCR</h2>
                    <div className="border-2 border-dashed border-white/10 rounded-xl p-8 text-center hover:border-cyan-500/30 transition">
                        <input type="file" ref={fileInputRef} onChange={handleUpload} className="hidden" accept=".jpg,.jpeg,.png,.pdf" />
                        <button onClick={() => fileInputRef.current?.click()} disabled={uploading}
                            className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-cyan-500/25 transition-all disabled:opacity-50">
                            {uploading ? '⏳ Uploading & Scanning...' : '📤 Upload Prescription / Lab Report'}
                        </button>
                        <p className="text-gray-500 text-sm mt-3">Supports JPG, PNG, PDF (max 10MB)</p>
                    </div>

                    {/* OCR Result */}
                    {ocrResult && (
                        <div className="mt-4 bg-white/5 border border-white/10 rounded-xl p-4">
                            <h3 className="text-sm font-semibold text-cyan-400 mb-2">📝 OCR Extracted Text</h3>
                            <pre className="text-gray-300 text-sm whitespace-pre-wrap font-mono">{ocrResult}</pre>
                        </div>
                    )}

                    {/* Existing Documents */}
                    {patient.documents && patient.documents.length > 0 && (
                        <div className="mt-4 space-y-2">
                            <h3 className="text-sm font-semibold text-gray-400 mb-2">Uploaded Documents</h3>
                            {patient.documents.map((doc, i) => (
                                <div key={i} className="flex items-center justify-between bg-white/5 rounded-xl p-3 border border-white/5">
                                    <div>
                                        <p className="text-white text-sm">{doc.filename}</p>
                                        <p className="text-gray-500 text-xs">{new Date(doc.uploadDate).toLocaleDateString()}</p>
                                    </div>
                                    {doc.ipfsHash !== 'QmHash...' && (
                                        <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded">🔗 On-Chain</span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PatientDetail;

import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { VoiceEntryButton } from './voice/VoiceEntryButton';
import { VoiceRecorder } from './voice/VoiceRecorder';
import { ExtractedData } from '../services/VoiceProcessor';
import { useTranslation } from 'react-i18next';

const API = `${import.meta.env.VITE_API_URL}/api`;

const COMMON_SYMPTOMS = [
    { key: "symptomFever", label: "Fever" },
    { key: "symptomCough", label: "Cough" },
    { key: "symptomShortnessOfBreath", label: "Shortness of Breath" },
    { key: "symptomChestPain", label: "Chest Pain" },
    { key: "symptomHeadache", label: "Headache" },
    { key: "symptomDizziness", label: "Dizziness" },
    { key: "symptomNausea", label: "Nausea" },
    { key: "symptomVomiting", label: "Vomiting" },
    { key: "symptomFatigue", label: "Fatigue" },
    { key: "symptomBodyAche", label: "Body Ache" },
    { key: "symptomAbdominalPain", label: "Abdominal Pain" }
];

const CaseCreate = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({
        patientName: '', age: '', gender: 'Male',
        symptoms: '', medicalHistory: '',
        bloodPressure: '', heartRate: '', temperature: '', spO2: ''
    });

    const [files, setFiles] = useState<File[]>([]);
    const [isVoiceOpen, setIsVoiceOpen] = useState(false);
    const [voiceLang, setVoiceLang] = useState('en-US');
    const [highlightedFields, setHighlightedFields] = useState<string[]>([]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const newFiles = Array.from(e.target.files);
            setFiles(prev => [...prev, ...newFiles].slice(0, 5));
        }
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleVoiceConfirm = (data: ExtractedData) => {
        const newFields: string[] = [];

        setForm(prev => {
            const next = { ...prev };
            if (data.patientName) { next.patientName = data.patientName; newFields.push('patientName'); }
            if (data.age) { next.age = data.age; newFields.push('age'); }
            if (data.gender) { next.gender = data.gender; newFields.push('gender'); }
            if (data.bloodPressure) { next.bloodPressure = data.bloodPressure; newFields.push('bloodPressure'); }
            if (data.heartRate) { next.heartRate = data.heartRate; newFields.push('heartRate'); }
            if (data.temperature) { next.temperature = data.temperature; newFields.push('temperature'); }
            if (data.spO2) { next.spO2 = data.spO2; newFields.push('spO2'); }

            if (data.symptoms) {
                const combined = [...new Set([...(prev.symptoms ? prev.symptoms.split(', ') : []), ...data.symptoms])].join(', ');
                next.symptoms = combined;
                newFields.push('symptoms');
            }

            if (data.medicalHistory) {
                const combined = [...new Set([...(prev.medicalHistory ? prev.medicalHistory.split(', ') : []), ...data.medicalHistory])].join(', ');
                next.medicalHistory = combined;
                newFields.push('medicalHistory');
            }

            return next;
        });

        setHighlightedFields(newFields);
        setTimeout(() => setHighlightedFields([]), 5000);
    };

    const toggleSymptom = (symptom: string) => {
        setForm(prev => {
            const currentSymptoms = prev.symptoms ? prev.symptoms.split(',').map(s => s.trim()).filter(Boolean) : [];
            const exists = currentSymptoms.includes(symptom);
            const nextSymptoms = exists
                ? currentSymptoms.filter(s => s !== symptom)
                : [...currentSymptoms, symptom];

            return { ...prev, symptoms: nextSymptoms.join(', ') };
        });
    };

    const handleMagicFill = async () => {
        if (files.length === 0) {
            alert("Please select a clinical document (Report/Prescription) first!");
            return;
        }
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const formData = new FormData();
            formData.append('document', files[0]);

            const res = await axios.post(`${API}/ocr/extract`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });

            const data = res.data;

            // Check if any medical data was found
            const hasData = data.name || data.age || data.vitals.bp || data.vitals.hr || data.symptoms.length > 0;
            if (!hasData) {
                alert("No medical data found in uploaded document. Please ensure the image is clear.");
                return;
            }

            setForm(prev => ({
                ...prev,
                patientName: data.name || prev.patientName,
                age: data.age || prev.age,
                gender: data.gender || prev.gender,
                symptoms: data.symptoms.length > 0 ? data.symptoms.join(", ") : prev.symptoms,
                medicalHistory: data.medical_history.length > 0 ? data.medical_history.join(", ") : prev.medicalHistory,
                bloodPressure: data.vitals.bp || prev.bloodPressure,
                heartRate: data.vitals.hr || prev.heartRate,
                temperature: data.vitals.temp || prev.temperature,
                spO2: data.vitals.spo2 || prev.spO2,
            }));

            alert("✨ Magic Fill successful! Form fields updated.");

        } catch (err: any) {
            console.error('[MagicFill] Error:', err);
            const msg = err.response?.data?.message || "Magic fill failed. Please ensure the document is clear and try again.";
            alert(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const payload = {
                patientName: form.patientName,
                age: Number(form.age),
                gender: form.gender,
                symptoms: form.symptoms.split(',').map(s => s.trim()).filter(Boolean),
                medicalHistory: form.medicalHistory.split(',').map(s => s.trim()).filter(Boolean),
                vitals: {
                    bloodPressure: form.bloodPressure || '120/80',
                    heartRate: Number(form.heartRate) || 72,
                    temperature: Number(form.temperature) || 98.6,
                    spO2: Number(form.spO2) || 98
                }
            };

            // 1. Create the case
            const res = await axios.post(`${API}/cases`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const caseId = res.data._id;

            // 2. Upload attachments if any
            if (files.length > 0) {
                for (const file of files) {
                    const formData = new FormData();
                    formData.append('document', file);
                    await axios.post(`${API}/cases/${caseId}/attachments`, formData, {
                        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
                    });
                }
                // 3. Re-analyze to include OCR data
                await axios.post(`${API}/cases/${caseId}/re-analyze`, {}, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            }

            navigate(`/cases/${caseId}`);
        } catch (err: any) {
            const msg = err.response?.data?.message || err.response?.data || err.message || 'Error creating case';
            alert(`Error: ${msg}`);
        } finally { setLoading(false); }
    };

    const inputClass = "w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition";

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 py-10 px-4">
            <div className="max-w-2xl mx-auto">
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl p-8">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="w-10 h-10 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg flex items-center justify-center text-white text-xl">📋</div>
                        <div className="flex-1">
                            <h2 className="text-2xl font-bold text-white">{t('createNewCase')}</h2>
                            <p className="text-gray-400 text-sm">AI will automatically analyze this case</p>
                        </div>
                        <VoiceEntryButton
                            isActive={isVoiceOpen}
                            onStart={(lang) => {
                                setVoiceLang(lang);
                                setIsVoiceOpen(true);
                            }}
                        />
                    </div>

                    <VoiceRecorder
                        isOpen={isVoiceOpen}
                        language={voiceLang}
                        onClose={() => setIsVoiceOpen(false)}
                        onConfirm={handleVoiceConfirm}
                    />

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-3">{t('patientInformation')}</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <input name="patientName" value={form.patientName} placeholder="Patient Full Name" onChange={handleChange} required
                                    className={`${inputClass} ${highlightedFields.includes('patientName') ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''}`} />
                                <input name="age" type="number" value={form.age} placeholder="Age" onChange={handleChange} required
                                    className={`${inputClass} ${highlightedFields.includes('age') ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''}`} />
                                <select name="gender" value={form.gender} onChange={handleChange}
                                    className={`${inputClass} ${highlightedFields.includes('gender') ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''}`}>
                                    <option value="Male" className="bg-slate-800">Male</option>
                                    <option value="Female" className="bg-slate-800">Female</option>
                                    <option value="Other" className="bg-slate-800">Other</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-3">{t('vitals')}</h3>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div><label className="text-xs text-gray-400 block mb-1">{t('bloodPressure')}</label><input name="bloodPressure" value={form.bloodPressure} placeholder="120/80" onChange={handleChange}
                                    className={`${inputClass} ${highlightedFields.includes('bloodPressure') ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''}`} /></div>
                                <div><label className="text-xs text-gray-400 block mb-1">{t('heartRate')}</label><input name="heartRate" type="number" value={form.heartRate} placeholder="72" onChange={handleChange}
                                    className={`${inputClass} ${highlightedFields.includes('heartRate') ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''}`} /></div>
                                <div><label className="text-xs text-gray-400 block mb-1">{t('temperature')}</label><input name="temperature" type="number" step="0.1" value={form.temperature} placeholder="98.6" onChange={handleChange}
                                    className={`${inputClass} ${highlightedFields.includes('temperature') ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''}`} /></div>
                                <div><label className="text-xs text-gray-400 block mb-1">{t('spO2')}</label><input name="spO2" type="number" value={form.spO2} placeholder="98" onChange={handleChange}
                                    className={`${inputClass} ${highlightedFields.includes('spO2') ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''}`} /></div>
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider">{t('symptoms')}</h3>
                                <span className="text-[10px] text-gray-500 font-medium">{t('quickSelectSymptoms')}</span>
                            </div>

                            <div className="flex flex-wrap gap-2 mb-4 p-3 bg-white/5 border border-white/10 rounded-xl">
                                {COMMON_SYMPTOMS.map(s => {
                                    const isSelected = form.symptoms.split(',').map(ss => ss.trim()).includes(s.label);
                                    return (
                                        <button
                                            key={s.key}
                                            type="button"
                                            onClick={() => toggleSymptom(s.label)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${isSelected
                                                ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 shadow-sm shadow-cyan-500/10'
                                                : 'bg-white/5 border-white/5 text-gray-400 hover:bg-white/10 hover:border-white/10'
                                                }`}
                                        >
                                            {t(s.key)}
                                        </button>
                                    );
                                })}
                            </div>

                            <textarea name="symptoms" value={form.symptoms} placeholder={t('symptoms')} onChange={handleChange} rows={3}
                                className={`${inputClass} mb-4 ${highlightedFields.includes('symptoms') ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''}`} />
                            <textarea name="medicalHistory" value={form.medicalHistory} placeholder={t('medicalHistory')} onChange={handleChange} rows={3}
                                className={`${inputClass} mb-6 ${highlightedFields.includes('medicalHistory') ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''}`} />

                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-3">📄 {t('clinicalAttachments')}</h3>
                            <div className="p-4 bg-white/5 border border-white/10 border-dashed rounded-xl text-center mb-4">
                                <input type="file" multiple onChange={handleFileChange} className="hidden" id="case-files" accept=".jpg,.jpeg,.png,.pdf" />
                                <label htmlFor="case-files" className="cursor-pointer group">
                                    <p className="text-white text-sm font-medium mb-1 group-hover:text-cyan-400 transition">{t('clickToAddReports')}</p>
                                    <p className="text-gray-500 text-xs">{t('max5Files')}</p>
                                </label>
                            </div>

                            {files.length > 0 && (
                                <button type="button" onClick={handleMagicFill} disabled={loading}
                                    className="w-full mb-6 py-2 bg-gradient-to-r from-purple-500/20 to-blue-500/20 border border-purple-500/30 text-purple-300 text-sm font-bold rounded-xl hover:from-purple-500/30 hover:to-blue-500/30 transition-all flex items-center justify-center gap-2">
                                    {loading ? '🪄 Extraction in progress...' : `✨ ${t('magicFill')}`}
                                </button>
                            )}

                            {/* File List Wrapper */}
                            {files.length > 0 && (
                                <div className="space-y-2 mb-6">
                                    {files.map((file, i) => (
                                        <div key={i} className="flex items-center justify-between p-2 bg-white/5 rounded-lg border border-white/5">
                                            <div className="flex items-center gap-2 overflow-hidden">
                                                <span className="text-xs">📄</span>
                                                <span className="text-white text-xs truncate max-w-[200px]" title={file.name}>{file.name}</span>
                                                <span className="text-gray-500 text-[10px]">{(file.size / 1024).toFixed(1)} KB</span>
                                            </div>
                                            <button type="button" onClick={() => removeFile(i)} className="text-gray-500 hover:text-red-400 text-xs px-2 p-1 transition">
                                                ✕
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <button type="submit" disabled={loading}
                            className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-blue-700 transition-all shadow-lg shadow-cyan-500/25 disabled:opacity-50">
                            {loading ? '⏳ Creating & Analyzing...' : `🤖 ${t('createCaseRunAI')}`}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CaseCreate;

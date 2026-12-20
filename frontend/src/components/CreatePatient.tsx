import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

const CreatePatient = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: '', age: '', gender: 'Male', contact: '',
        symptoms: '', history: '',
        bloodPressure: '', heartRate: '', temperature: '', spO2: ''
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const payload = {
                name: formData.name,
                age: Number(formData.age),
                gender: formData.gender,
                contact: formData.contact,
                symptoms: formData.symptoms.split(',').map(s => s.trim()).filter(Boolean),
                history: formData.history.split(',').map(s => s.trim()).filter(Boolean),
                vitals: {
                    bloodPressure: formData.bloodPressure || '120/80',
                    heartRate: Number(formData.heartRate) || 72,
                    temperature: Number(formData.temperature) || 98.6,
                    spO2: Number(formData.spO2) || 98
                }
            };
            await axios.post(`${API}/patients`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            navigate('/dashboard');
        } catch (err: any) {
            const msg = err.response?.data?.message || err.response?.data || err.message || 'Error creating case';
            alert(`Error: ${msg}`);
        } finally { setLoading(false); }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 py-10 px-4">
            <div className="max-w-2xl mx-auto">
                <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-8">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="w-10 h-10 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg flex items-center justify-center">
                            <span className="text-white text-xl">+</span>
                        </div>
                        <h2 className="text-2xl font-bold text-white">Register New Patient</h2>
                    </div>
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Personal Info */}
                        <div>
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-3">Personal Information</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <input name="name" placeholder="Full Name" onChange={handleChange} required
                                    className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition" />
                                <input name="age" type="number" placeholder="Age" onChange={handleChange} required
                                    className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition" />
                                <select name="gender" onChange={handleChange}
                                    className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition">
                                    <option value="Male" className="bg-slate-800">Male</option>
                                    <option value="Female" className="bg-slate-800">Female</option>
                                    <option value="Other" className="bg-slate-800">Other</option>
                                </select>
                                <input name="contact" placeholder="Contact Number" onChange={handleChange} required
                                    className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition" />
                            </div>
                        </div>

                        {/* Vitals */}
                        <div>
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-3">Vitals</h3>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div>
                                    <label className="text-xs text-gray-400 mb-1 block">Blood Pressure</label>
                                    <input name="bloodPressure" placeholder="120/80" onChange={handleChange}
                                        className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition" />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-400 mb-1 block">Heart Rate</label>
                                    <input name="heartRate" type="number" placeholder="72" onChange={handleChange}
                                        className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition" />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-400 mb-1 block">Temperature (°F)</label>
                                    <input name="temperature" type="number" step="0.1" placeholder="98.6" onChange={handleChange}
                                        className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition" />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-400 mb-1 block">SpO2 (%)</label>
                                    <input name="spO2" type="number" placeholder="98" onChange={handleChange}
                                        className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition" />
                                </div>
                            </div>
                        </div>

                        {/* Symptoms & History */}
                        <div>
                            <h3 className="text-sm font-semibold text-cyan-400 uppercase tracking-wider mb-3">Clinical Details</h3>
                            <textarea name="symptoms" placeholder="Symptoms (comma separated, e.g. chest pain, fever, cough)" onChange={handleChange} rows={3}
                                className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition mb-4" />
                            <textarea name="history" placeholder="Medical History (comma separated, e.g. diabetes, hypertension)" onChange={handleChange} rows={3}
                                className="w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition" />
                        </div>

                        <button type="submit" disabled={loading}
                            className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-blue-700 transition-all duration-300 shadow-lg shadow-cyan-500/25 disabled:opacity-50">
                            {loading ? 'Registering...' : '🩺 Register Patient'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CreatePatient;

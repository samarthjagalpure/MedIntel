import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const API = `${import.meta.env.VITE_API_URL}/api`;

const Profile = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [form, setForm] = useState({
        username: '',
        degree: '',
        experience: '',
        specialty: '',
        phone: '',
        address: '',
        clinicName: ''
    });

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API}/auth/profile`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setUser(res.data);
            setForm({
                username: res.data.username || '',
                degree: res.data.degree || '',
                experience: res.data.experience || '',
                specialty: res.data.specialty || '',
                phone: res.data.contactInfo?.phone || '',
                address: res.data.contactInfo?.address || '',
                clinicName: res.data.clinicName || ''
            });
        } catch (err) {
            console.error("Failed to fetch profile", err);
        } finally {
            setLoading(false);
        }
    };

    const [success, setSuccess] = useState('');
    const [error, setError] = useState('');

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setSuccess('');
        setError('');
        try {
            const token = localStorage.getItem('token');
            const res = await axios.put(`${API}/auth/profile`, form, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setUser(res.data);
            setSuccess("Profile updated successfully!");

            // Update localstorage user name if changed
            const localUser = JSON.parse(localStorage.getItem('user') || '{}');
            localUser.username = res.data.username;
            localUser.specialty = res.data.specialty;
            localStorage.setItem('user', JSON.stringify(localUser));

            // Sync form just in case
            setForm({
                username: res.data.username || '',
                degree: res.data.degree || '',
                experience: res.data.experience || '',
                specialty: res.data.specialty || '',
                phone: res.data.contactInfo?.phone || '',
                address: res.data.contactInfo?.address || '',
                clinicName: res.data.clinicName || ''
            });

            // Hide success after 3 seconds
            setTimeout(() => setSuccess(''), 3000);
        } catch (err: any) {
            setError(err.response?.data?.message || "Failed to update profile");
        } finally {
            setSaving(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/');
    };

    const handleDeleteAccount = async () => {
        if (!window.confirm("Are you sure you want to PERMANENTLY delete your account? This cannot be undone.")) return;

        try {
            const token = localStorage.getItem('token');
            await axios.delete(`${API}/auth/profile`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            handleLogout();
        } catch (err) {
            alert("Failed to delete account");
        }
    };

    if (loading) return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-cyan-400">Loading profile...</div>;

    const inputClass = "w-full p-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition disabled:opacity-50";

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 py-10 px-4">
            <div className="max-w-3xl mx-auto">
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-cyan-600/20 to-blue-600/20 p-8 border-b border-white/10">
                        <div className="flex items-center gap-6">
                            <div className="w-20 h-20 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-2xl flex items-center justify-center text-white text-3xl font-bold">
                                {user.username[0].toUpperCase()}
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-white">{user.username}</h1>
                                <p className="text-cyan-400 uppercase tracking-widest text-xs font-bold mt-1">{user.role}</p>
                            </div>
                        </div>
                    </div>

                    <div className="p-8">
                        {error && <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm flex items-center gap-3">
                            <span>❌</span> {error}
                        </div>}
                        {success && <div className="mb-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-sm flex items-center gap-3">
                            <span>✅</span> {success}
                        </div>}

                        <form onSubmit={handleSave} className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="text-xs text-gray-400 block mb-2 font-semibold uppercase tracking-wider">Account Information</label>
                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-[10px] text-gray-500 mb-1">Username</p>
                                            <input value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} className={inputClass} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-500 mb-1">Email (Primary)</p>
                                            <input value={user.email} disabled className={inputClass + " opacity-40"} />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs text-gray-400 block mb-2 font-semibold uppercase tracking-wider">Professional Details</label>
                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-[10px] text-gray-500 mb-1">Degree / Qualification</p>
                                            <input value={form.degree} onChange={e => setForm({ ...form, degree: e.target.value })} placeholder="e.g. MBBS, MD" className={inputClass} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-500 mb-1">Specialty</p>
                                            <select value={form.specialty} onChange={e => setForm({ ...form, specialty: e.target.value })} className={inputClass}>
                                                <option value="" className="bg-slate-800">General</option>
                                                <option value="Cardiology" className="bg-slate-800">Cardiology</option>
                                                <option value="Pulmonology" className="bg-slate-800">Pulmonology</option>
                                                <option value="Neurology" className="bg-slate-800">Neurology</option>
                                                <option value="Gastroenterology" className="bg-slate-800">Gastroenterology</option>
                                                <option value="Internal Medicine" className="bg-slate-800">Internal Medicine</option>
                                                <option value="Emergency Medicine" className="bg-slate-800">Emergency Medicine</option>
                                            </select>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-500 mb-1">Clinic Name</p>
                                            <input value={form.clinicName} onChange={e => setForm({ ...form, clinicName: e.target.value })} placeholder="e.g. City General Hospital" className={inputClass} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-500 mb-1">Experience (Years)</p>
                                            <input value={form.experience} onChange={e => setForm({ ...form, experience: e.target.value })} placeholder="e.g. 5 Years" className={inputClass} />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-6 border-t border-white/5">
                                <label className="text-xs text-gray-400 block mb-2 font-semibold uppercase tracking-wider">Contact Details</label>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <p className="text-[10px] text-gray-500 mb-1">Phone Number</p>
                                        <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+1 234 567 890" className={inputClass} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-gray-500 mb-1">Clinic Address</p>
                                        <input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="123 Medical St, Health City" className={inputClass} />
                                    </div>
                                </div>
                            </div>

                            <div className="pt-8 flex flex-col sm:flex-row gap-4 justify-between items-center border-t border-white/5">
                                <div className="flex gap-4">
                                    <button type="submit" disabled={saving} className="px-8 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-cyan-500/25 transition-all">
                                        {saving ? '⏳ Saving...' : '💾 Save Changes'}
                                    </button>
                                    <button type="button" onClick={fetchProfile} className="px-6 py-3 text-gray-400 hover:text-white text-sm transition">
                                        Reset Changes
                                    </button>
                                </div>

                                <div className="flex gap-4">
                                    <button type="button" onClick={handleLogout} className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-gray-300 rounded-xl text-sm font-bold transition">
                                        Logout
                                    </button>
                                    <button type="button" onClick={handleDeleteAccount} className="px-6 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 rounded-xl text-sm font-bold transition">
                                        Delete Account
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Profile;

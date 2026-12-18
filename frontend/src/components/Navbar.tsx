import { Link, useLocation } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import { useSocket } from '../context/SocketContext';
import { LanguageSwitcher } from './layout/LanguageSwitcher';
import { useTranslation } from 'react-i18next';

const Navbar = () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const role = user.role || '';
    const normalizedRole = role.toLowerCase();
    const location = useLocation();
    const { emergency, sosAccepted } = useSocket();
    const { t } = useTranslation();

    if (!token) return null;

    const isClinician = normalizedRole === 'specialist' || normalizedRole === 'doctor';
    const isActive = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');
    const linkClass = (path: string) =>
        `px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isActive(path) ? 'bg-white/10 text-cyan-400' : 'text-gray-400 hover:text-white hover:bg-white/5'}`;

    return (
        <div className="sticky top-0 z-50">
            {/* Global Emergency Banner */}
            {emergency && isClinician && (
                <div className="bg-red-600 animate-pulse text-white py-1 px-4 text-center font-black text-[10px] tracking-widest flex items-center justify-center gap-3">
                    <span>🚨</span> GLOBAL EMERGENCY ACTIVE - IMMEDIATE CLINICAL RECEPTION REQUIRED <span>🚨</span>
                </div>
            )}

            <nav className="bg-slate-900/80 backdrop-blur-xl border-b border-white/5">
                <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-6">
                        <Link to="/dashboard" className="flex items-center gap-2">
                            <span className="text-xl">🏥</span>
                            <span className="text-lg font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">MedIntel CDSS</span>
                        </Link>
                        <div className="flex items-center gap-1">
                            <Link to="/dashboard" className={linkClass('/dashboard')}>{t('dashboard')}</Link>
                            <Link to="/cases" className={linkClass('/cases')}>{t('cases')}</Link>
                            {(normalizedRole === 'phw' || normalizedRole === 'admin') && (
                                <Link to="/cases/new" className={linkClass('/cases/new')}>+ {t('newCase')}</Link>
                            )}
                            {isClinician && (
                                <Link to="/specialist" className={linkClass('/specialist')}>My Queue</Link>
                            )}
                            {isClinician && (
                                <Link
                                    to="/sos-requests"
                                    className={`relative px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${isActive('/sos-requests')
                                        ? 'bg-red-600/20 text-red-400 border border-red-600/30'
                                        : 'text-red-400/70 hover:text-red-400 hover:bg-red-600/10 border border-transparent hover:border-red-600/20'
                                        }`}
                                >
                                    🚨 SOS Inbox
                                    {emergency && (
                                        <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-slate-900 animate-pulse"></span>
                                    )}
                                </Link>
                            )}
                            {normalizedRole === 'phw' && (
                                <Link
                                    to="/phw-emergency"
                                    className={`relative px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${isActive('/phw-emergency')
                                        ? 'bg-red-600/20 text-red-400 border border-red-600/30'
                                        : 'text-red-400/70 hover:text-red-400 hover:bg-red-600/10 border border-transparent hover:border-red-600/20'
                                        }`}
                                >
                                    {t('emergency')}
                                    {sosAccepted && (
                                        <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-slate-900 animate-pulse" />
                                    )}
                                </Link>
                            )}
                            <Link to="/doctor" className={linkClass('/doctor')}>NLP Query</Link>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <LanguageSwitcher />
                        <NotificationBell />
                        <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-lg text-xs font-semibold uppercase ${['specialist', 'doctor'].includes(normalizedRole) ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' :
                                normalizedRole === 'admin' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                                    'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                                }`}>{normalizedRole}</span>
                            <Link to="/profile" className="flex items-center gap-2 hover:opacity-80 transition">
                                <span className="text-gray-400 text-sm font-medium">{user.username}</span>
                                <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center text-[10px] text-cyan-400 font-bold border border-white/5">
                                    {user.username ? user.username[0].toUpperCase() : '?'}
                                </div>
                            </Link>
                        </div>
                    </div>
                </div>
            </nav>
        </div>
    );
};

export default Navbar;

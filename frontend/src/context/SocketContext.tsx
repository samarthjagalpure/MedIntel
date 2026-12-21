import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface SOSAlert {
    id: string;
    caseId: string | null;
    phwId: string | null;
    message: string;
    timestamp: Date;
    phw: {
        name: string;
        clinic: string;
        phone: string;
        address: string;
        email: string;
    };
    status: 'active' | 'accepted' | 'dismissed';
}

interface SentSOS {
    id: string;
    timestamp: Date;
    status: 'pending' | 'accepted';
    doctorId?: string;
    doctorName?: string;
    acceptedAt?: Date;
}

interface SocketContextType {
    socket: Socket | null;
    emergency: any | null;
    response: any | null;
    sosAccepted: any | null;
    alerts: SOSAlert[];
    mySentSOS: SentSOS[];
    clearEmergency: () => void;
    clearSOSAccepted: () => void;
    acceptEmergency: (caseId: string | null, phwId?: string) => void;
    dismissSOS: (id: string) => void;
    clearSOS: (id: string) => void;
    updateAlert: (id: string, updates: Partial<SOSAlert>) => void;
    addSentSOS: (sos: SentSOS) => void;
}

const SocketContext = createContext<SocketContextType>({
    socket: null,
    emergency: null,
    response: null,
    sosAccepted: null,
    alerts: [],
    mySentSOS: [],
    clearEmergency: () => { },
    clearSOSAccepted: () => { },
    acceptEmergency: () => { },
    dismissSOS: () => { },
    clearSOS: () => { },
    updateAlert: () => { },
    addSentSOS: () => { }
});

export const useSocket = () => useContext(SocketContext);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [socket, setSocket] = useState<Socket | null>(null);
    const [emergency, setEmergency] = useState<any | null>(null);
    const [response, setResponse] = useState<any | null>(null);
    const [sosAccepted, setSOSAccepted] = useState<any | null>(null);

    // Initial user calculation from storage
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    const [alerts, setAlerts] = useState<SOSAlert[]>(() => {
        const uid = JSON.parse(localStorage.getItem('user') || '{}').id;
        if (!uid) return [];
        const saved = localStorage.getItem(`medintel_alerts_${uid}`);
        return saved ? JSON.parse(saved) : [];
    });

    const [mySentSOS, setMySentSOS] = useState<SentSOS[]>(() => {
        const uid = JSON.parse(localStorage.getItem('user') || '{}').id;
        if (!uid) return [];
        const saved = localStorage.getItem(`medintel_my_sos_${uid}`);
        return saved ? JSON.parse(saved) : [];
    });

    const socketRef = useRef<Socket | null>(null);

    // Profile Switching: Logic to handle logout/login WITHOUT refresh
    useEffect(() => {
        const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        const uid = currentUser.id;

        if (!uid) {
            setAlerts([]);
            setMySentSOS([]);
            return;
        }

        const ALERTS_KEY = `medintel_alerts_${uid}`;
        const MY_SOS_KEY = `medintel_my_sos_${uid}`;

        const savedAlerts = JSON.parse(localStorage.getItem(ALERTS_KEY) || '[]');
        const savedMySOS = JSON.parse(localStorage.getItem(MY_SOS_KEY) || '[]');

        setAlerts(savedAlerts);
        setMySentSOS(savedMySOS);

        console.log(`👤 [Context] Active user: ${uid}. Persistence synced.`);
    }, [user.id]);

    // Sync to localStorage (User-Siloed)
    useEffect(() => {
        const uid = JSON.parse(localStorage.getItem('user') || '{}').id;
        if (uid) {
            localStorage.setItem(`medintel_alerts_${uid}`, JSON.stringify(alerts));
        }
    }, [alerts]);

    useEffect(() => {
        const uid = JSON.parse(localStorage.getItem('user') || '{}').id;
        if (uid) {
            localStorage.setItem(`medintel_my_sos_${uid}`, JSON.stringify(mySentSOS));
        }
    }, [mySentSOS]);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token || !user.id) return;
        if (socketRef.current?.connected) return;

        console.log('🔌 [Socket] Connecting for user:', user.username);
        const newSocket = io(import.meta.env.VITE_API_URL, {
            transports: ['polling', 'websocket'],
            reconnection: true
        });

        newSocket.on('connect', () => {
            console.log('✅ [Socket] Connected:', newSocket.id);
            newSocket.emit('join', user.id);
        });

        newSocket.on('emergency_broadcast', (data: any) => {
            const role = (user.role || '').toLowerCase();
            const isClinician = role === 'doctor' || role === 'specialist';

            if (isClinician) {
                setEmergency(data);
                setAlerts(prev => {
                    const key = data.caseId?.toString() || data.timestamp?.toString();
                    if (prev.some(a => (a.caseId?.toString() || a.timestamp?.toString()) === key)) return prev;
                    return [{
                        id: Math.random().toString(36).slice(2),
                        caseId: data.caseId,
                        phwId: data.phwId || null,
                        message: data.message,
                        timestamp: new Date(data.timestamp),
                        phw: data.phw || {},
                        status: 'active'
                    }, ...prev];
                });
            }
        });

        newSocket.on('sos_accepted', (data: any) => {
            setSOSAccepted(data);
            setMySentSOS(prev => prev.map(s =>
                s.status === 'pending' ? {
                    ...s,
                    status: 'accepted',
                    doctorId: data.doctorId,
                    doctorName: data.doctorName,
                    acceptedAt: new Date(data.timestamp)
                } : s
            ));
        });

        newSocket.on('emergency_responded', (data: any) => {
            setResponse(data);
        });

        socketRef.current = newSocket;
        setSocket(newSocket);

        return () => {
            newSocket.removeAllListeners();
            newSocket.close();
            socketRef.current = null;
        };
    }, [user.id, user.username]);

    const clearEmergency = () => {
        setEmergency(null);
        setResponse(null);
    };
    const clearSOSAccepted = () => setSOSAccepted(null);

    const acceptEmergency = (caseId: string | null, phwId?: string) => {
        if (socket && user.id) {
            socket.emit('emergency_accept', { caseId, phwId, doctorName: user.username, doctorId: user.id });
            setAlerts(prev => prev.map(a =>
                (a.caseId === caseId && (caseId !== null || a.phwId === phwId)) ? { ...a, status: 'accepted' } : a
            ));
            setEmergency(null);
        }
    };

    const dismissSOS = (id: string) => {
        setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'dismissed' } : a));
        setEmergency(null);
    };
    const clearSOS = (id: string) => setAlerts(prev => prev.filter(a => a.id !== id));
    const updateAlert = (id: string, updates: Partial<SOSAlert>) => {
        setAlerts(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
    };
    const addSentSOS = (sos: SentSOS) => setMySentSOS(prev => [sos, ...prev]);

    return (
        <SocketContext.Provider value={{
            socket, emergency, response, sosAccepted, alerts, mySentSOS,
            clearEmergency, clearSOSAccepted, acceptEmergency,
            dismissSOS, clearSOS, updateAlert, addSentSOS
        }}>
            {children}
        </SocketContext.Provider>
    );
};

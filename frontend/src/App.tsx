import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Login from './components/Login';

// Legacy pages (preserved)
import Dashboard from './components/Dashboard';
import CreatePatient from './components/CreatePatient';
import PatientDetail from './components/PatientDetail';
import DoctorDashboard from './components/DoctorDashboard';

// CDSS pages
import CaseCreate from './components/CaseCreate';
import CaseList from './components/CaseList';
import CaseDetail from './components/CaseDetail';
import SpecialistDashboard from './components/SpecialistDashboard';
import SpecialistReview from './components/SpecialistReview';
import ForgotPassword from './components/ForgotPassword';
import ResetPassword from './components/ResetPassword';
import Profile from './components/Profile';
import SOSRequests from './components/SOSRequests';
import DirectChat from './components/DirectChat';
import PHWEmergencyDashboard from './components/PHWEmergencyDashboard';

import { Navigate } from 'react-router-dom';

import { SocketProvider } from './context/SocketContext';
import EmergencyOverlay from './components/EmergencyOverlay';
import GlobalSOSButton from './components/GlobalSOSButton';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('token');
  if (!token) return <Navigate to="/" replace />;
  return <>{children}</>;
};

function App() {
  return (
    <Router>
      <SocketProvider>
        <div className="min-h-screen bg-slate-900 font-sans text-gray-100">
          <Navbar />
          <EmergencyOverlay />
          <GlobalSOSButton />
          <React.Suspense fallback={<div className="min-h-screen flex items-center justify-center text-cyan-400">Loading MedIntel...</div>}>
            <Routes>
              {/* Auth */}
              <Route path="/" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password/:token" element={<ResetPassword />} />

              {/* Legacy routes (preserved) - Protected */}
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/create-patient" element={<ProtectedRoute><CreatePatient /></ProtectedRoute>} />
              <Route path="/patient/:id" element={<ProtectedRoute><PatientDetail /></ProtectedRoute>} />
              <Route path="/doctor" element={<ProtectedRoute><DoctorDashboard /></ProtectedRoute>} />

              {/* CDSS routes - Protected */}
              <Route path="/cases" element={<ProtectedRoute><CaseList /></ProtectedRoute>} />
              <Route path="/cases/new" element={<ProtectedRoute><CaseCreate /></ProtectedRoute>} />
              <Route path="/cases/:id" element={<ProtectedRoute><CaseDetail /></ProtectedRoute>} />

              {/* Specialist routes - Protected */}
              <Route path="/specialist" element={<ProtectedRoute><SpecialistDashboard /></ProtectedRoute>} />
              <Route path="/specialist/review/:id" element={<ProtectedRoute><SpecialistReview /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              <Route path="/sos-requests" element={<ProtectedRoute><SOSRequests /></ProtectedRoute>} />
              <Route path="/phw-emergency" element={<ProtectedRoute><PHWEmergencyDashboard /></ProtectedRoute>} />
              <Route path="/direct-chat/:userId" element={<ProtectedRoute><DirectChat /></ProtectedRoute>} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </React.Suspense>
        </div>
      </SocketProvider>
    </Router>
  );
}

export default App;

import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { MoMProvider, useMoM } from './context/MoMContext';

import Layout from './components/Layout';

import Dashboard from './pages/Dashboard';
import UploadMoM from './pages/UploadMoM';
import MoMList from './pages/MoMList';
import MoMDetail from './pages/MoMDetail';
import SettingsPage from './pages/Settings';
import Login from './pages/Login';

// 🔴 NEW: Email-based Action Item Update page
import UpdateActionItem from './pages/src/pages/UpdateActionItem';

const AppContent: React.FC = () => {
  const { isLoggedIn, isLoading } = useMoM();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white gap-4">
        <div className="w-12 h-12 border-4 border-blue-900 border-t-blue-500 rounded-full animate-spin"></div>
        <p className="text-slate-400 font-medium animate-pulse">
          Initializing MinutesMaster...
        </p>
      </div>
    );
  }

  return (
    <Router>
      <Routes>

        {/* =====================================================
            🔹 PUBLIC / EMAIL-BASED ACTION ITEM UPDATE ROUTE
            - No Layout, No Sidebar, No Auth Required
            - Must be FIRST to prevent auth redirects
        ====================================================== */}
        <Route
          path="/update-action-item"
          element={<UpdateActionItem />}
        />

        {/* =====================================================
            🔹 AUTHENTICATED APPLICATION ROUTES
        ====================================================== */}
        {isLoggedIn ? (
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="upload" element={<UploadMoM />} />
            <Route path="meetings" element={<MoMList />} />
            <Route path="meetings/:id" element={<MoMDetail />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        ) : (
          <>
            <Route path="/login" element={<Login />} />
            {/* Only redirect non-update-action-item routes to login */}
          </>
        )}
        
        {/* Fallback: redirect unknown routes */}
        <Route path="*" element={<Navigate to={isLoggedIn ? "/" : "/login"} replace />} />
      </Routes>
    </Router>
  );
};

const App: React.FC = () => {
  return (
    <MoMProvider>
      <AppContent />
    </MoMProvider>
  );
};

export default App;

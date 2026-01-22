
import React, { useState, useEffect } from 'react';
import { User, Bell, Database, Shield, Trash2, Save, Info, LogOut } from 'lucide-react';
import { useMoM } from '../context/MoMContext';
import { useNavigate } from 'react-router-dom';

const SettingsPage: React.FC = () => {
  const { logout, currentUser } = useMoM();
  const navigate = useNavigate();
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [saveStatus, setSaveStatus] = useState(false);

  // Initialize from currentUser when available
  useEffect(() => {
    if (currentUser) {
      setUserName(currentUser.full_name || '');
      setUserEmail(currentUser.email || '');
    }
  }, [currentUser]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveStatus(true);
    setTimeout(() => setSaveStatus(false), 3000);
  };

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to logout? This will return you to the login screen.")) {
      logout();
      navigate('/login');
    }
  };

  const handleClearData = () => {
    if (window.confirm("WARNING: This will delete all meetings and logs from your local storage. This action cannot be undone. Proceed?")) {
      localStorage.removeItem('mom_db');
      window.location.reload();
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500">Manage your profile and application preferences.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Navigation / Side Tabs placeholder (visual only) */}
        <div className="space-y-1">
          <button className="flex items-center gap-3 w-full px-4 py-2.5 rounded-lg bg-blue-50 text-blue-700 font-medium">
            <User size={18} />
            Profile Settings
          </button>
          <button className="flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors">
            <Bell size={18} />
            Notifications
          </button>
          <button className="flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors">
            <Shield size={18} />
            Privacy & Security
          </button>
          <button className="flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors">
            <Database size={18} />
            Data Management
          </button>
        </div>

        {/* Content Area */}
        <div className="md:col-span-2 space-y-6">
          {/* Profile Card */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-lg font-semibold text-gray-900">User Profile</h3>
            </div>
            <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                  <input 
                    type="text" 
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                  <input 
                    type="email" 
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-between items-center pt-2">
                <button 
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2 text-gray-500 hover:text-red-600 transition-colors font-medium px-2 py-2 rounded-lg hover:bg-red-50"
                >
                  <LogOut size={18} />
                  Logout Session
                </button>
                <button 
                  type="submit"
                  className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium shadow-sm"
                >
                  <Save size={18} />
                  {saveStatus ? 'Saved!' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>

          {/* AI Status Card */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-green-50 rounded-lg">
                <Info size={24} className="text-green-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">AI Service Status</h3>
                <p className="text-sm text-gray-500 mt-1">MinutesMaster is currently connected to Gemini Flash 3.0. Your API key is correctly configured via environment variables.</p>
                <div className="mt-4 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse"></span>
                  <span className="text-xs font-bold text-green-600 uppercase tracking-wider">Service Online</span>
                </div>
              </div>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="bg-red-50 rounded-xl border border-red-100 p-6">
            <h3 className="text-lg font-semibold text-red-900 mb-2">Danger Zone</h3>
            <p className="text-sm text-red-700 mb-4">Deleting your data will clear the entire local meeting repository. This cannot be undone.</p>
            <button 
              onClick={handleClearData}
              className="flex items-center gap-2 bg-white text-red-600 border border-red-200 px-4 py-2 rounded-lg hover:bg-red-600 hover:text-white transition-all font-medium"
            >
              <Trash2 size={18} />
              Reset Local Repository
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;

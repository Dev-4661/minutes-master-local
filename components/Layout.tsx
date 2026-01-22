
import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FileText, Upload, Settings, LogOut } from 'lucide-react';
import { useMoM } from '../context/MoMContext';

const Layout: React.FC = () => {
  const { logout, currentUser } = useMoM();
  const navigate = useNavigate();

  // Get user initials from full_name
  const getInitials = (fullName: string | null | undefined): string => {
    if (!fullName) return 'U';
    const parts = fullName.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return fullName.substring(0, 2).toUpperCase();
  };

  // Get user role display
  const getUserRole = (role: string | null | undefined): string => {
    if (!role) return 'User';
    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
  };

  const displayName = currentUser?.full_name || 'User';
  const displayRole = getUserRole(currentUser?.role);
  const initials = getInitials(currentUser?.full_name);

  const handleLogout = () => {
    if (window.confirm("Sign out of MinutesMaster?")) {
      logout();
      navigate('/login');
    }
  };

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col shadow-xl">
        <div className="p-6 border-b border-slate-800">
          <h1 className="text-2xl font-bold tracking-tight text-blue-400">MinutesMaster</h1>
          <p className="text-xs text-slate-400 mt-1">AI-Powered Meetings</p>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <NavLink 
            to="/" 
            className={({ isActive }) => 
              `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`
            }
          >
            <LayoutDashboard size={20} />
            <span>Dashboard</span>
          </NavLink>
          
          <NavLink 
            to="/upload" 
            className={({ isActive }) => 
              `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`
            }
          >
            <Upload size={20} />
            <span>Upload & Parse</span>
          </NavLink>

          <NavLink 
            to="/meetings" 
            className={({ isActive }) => 
              `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`
            }
          >
            <FileText size={20} />
            <span>Meetings Repository</span>
          </NavLink>
        </nav>

        <div className="p-4 border-t border-slate-800">
           <NavLink 
            to="/settings" 
            className={({ isActive }) => 
              `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors w-full ${isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`
            }
          >
            <Settings size={20} />
            <span>Settings</span>
          </NavLink>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <header className="bg-white border-b px-8 py-4 flex justify-between items-center sticky top-0 z-10 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-800">Overview</h2>
          <div className="flex items-center gap-6">
             <div className="flex items-center gap-3 pr-6 border-r border-gray-100">
                <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold border border-blue-200">
                   {initials}
                </div>
                <div className="flex flex-col">
                    <span className="text-sm font-bold text-gray-800 leading-none">{displayName}</span>
                    <span className="text-[10px] text-gray-400 uppercase font-bold tracking-tighter">{displayRole}</span>
                </div>
             </div>
             
             <button 
                onClick={handleLogout}
                className="flex items-center gap-2 text-gray-400 hover:text-red-500 transition-colors group"
                title="Logout Account"
             >
                <LogOut size={18} className="group-hover:translate-x-0.5 transition-transform" />
                <span className="text-sm font-medium">Logout</span>
             </button>
          </div>
        </header>
        <div className="p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default Layout;

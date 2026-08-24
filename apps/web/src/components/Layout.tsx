import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Activity, Calendar, User, LogOut, Shield, Stethoscope, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest } from '../api/client';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, refetchUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleConnectCalendar = async () => {
    try {
      const res = await apiRequest('/api/calendar/connect');
      if (res.url) {
        window.open(res.url, '_blank', 'width=600,height=600');
        setTimeout(() => refetchUser(), 3000);
      }
    } catch (err) {
      alert('Failed to connect Google Calendar');
    }
  };

  const handleDisconnectCalendar = async () => {
    try {
      await apiRequest('/api/calendar/disconnect', { method: 'DELETE' });
      await refetchUser();
    } catch (err) {
      alert('Failed to disconnect Google Calendar');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Header Navbar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2.5 font-bold text-lg text-white">
              <div className="p-2 bg-cyan-600 rounded-xl shadow-md">
                <Activity className="w-5 h-5 text-white" />
              </div>
              <span className="tracking-tight font-extrabold bg-linear-to-r from-white via-slate-100 to-cyan-400 bg-clip-text text-transparent">
                CareFlow Health
              </span>
            </Link>

            {user && (
              <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
                {user.role === 'PATIENT' && (
                  <>
                    <Link
                      to="/patient"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        location.pathname === '/patient' ? 'bg-slate-800 text-cyan-400' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Dashboard
                    </Link>
                    <Link
                      to="/patient/doctors"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        location.pathname === '/patient/doctors' ? 'bg-slate-800 text-cyan-400' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Find Doctors & Book
                    </Link>
                    <Link
                      to="/patient/appointments"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        location.pathname === '/patient/appointments' ? 'bg-slate-800 text-cyan-400' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      My Appointments & Care
                    </Link>
                  </>
                )}

                {user.role === 'DOCTOR' && (
                  <>
                    <Link
                      to="/doctor"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        location.pathname === '/doctor' ? 'bg-slate-800 text-cyan-400' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Doctor Dashboard
                    </Link>
                    <Link
                      to="/doctor/appointments"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        location.pathname === '/doctor/appointments' ? 'bg-slate-800 text-cyan-400' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Patient Consultations
                    </Link>
                  </>
                )}

                {user.role === 'ADMIN' && (
                  <>
                    <Link
                      to="/admin"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        location.pathname === '/admin' ? 'bg-slate-800 text-cyan-400' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Admin Dashboard
                    </Link>
                    <Link
                      to="/admin/doctors"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        location.pathname === '/admin/doctors' ? 'bg-slate-800 text-cyan-400' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Doctor & Working Hours Config
                    </Link>
                  </>
                )}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-4">
            {user ? (
              <>
                {/* Google Calendar sync indicator */}
                {user.calendarConnection?.isConnected ? (
                  <button
                    onClick={handleDisconnectCalendar}
                    className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-900/50 text-emerald-300 border border-emerald-700/50 hover:bg-rose-900/50 hover:text-rose-300 transition"
                    title="Google Calendar Synced - Click to disconnect"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Calendar Synced
                  </button>
                ) : (
                  <button
                    onClick={handleConnectCalendar}
                    className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-800 text-cyan-300 border border-slate-700 hover:bg-slate-700 transition"
                  >
                    <Calendar className="w-3.5 h-3.5" /> Sync Google Calendar
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-cyan-400 border border-slate-700">
                    {user.role}
                  </span>
                  <span className="text-xs font-medium text-slate-200 hidden sm:inline">{user.name}</span>
                  <button
                    onClick={() => {
                      logout();
                      navigate('/login');
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition"
                    title="Logout"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Link to="/login" className="px-3.5 py-1.5 text-slate-300 hover:text-white transition">
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition shadow-xs"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">{children}</main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 CareFlow Health SaaS Inc. All rights reserved.</span>
          <span className="text-[11px] text-slate-400">
            AI Triage & Clinical Summarizer is an administrative prep tool and not a medical diagnosis provider.
          </span>
        </div>
      </footer>
    </div>
  );
};

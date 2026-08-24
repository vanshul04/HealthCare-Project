import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { Users, Stethoscope, Calendar, AlertTriangle, ShieldCheck, Plus, Clock, CheckCircle } from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const [health, setHealth] = useState<any>(null);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [specs, setSpecs] = useState<any[]>([]);
  const [failures, setFailures] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Add doctor form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('doctor123');
  const [specializationId, setSpecializationId] = useState('');
  const [fee, setFee] = useState('120');

  // Leave form state
  const [leaveDoctorId, setLeaveDoctorId] = useState('');
  const [leaveStartDate, setLeaveStartDate] = useState('');
  const [leaveEndDate, setLeaveEndDate] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveResult, setLeaveResult] = useState<any | null>(null);

  const loadAdminData = async () => {
    try {
      const [healthRes, docsRes, specsRes, failRes] = await Promise.all([
        apiRequest('/api/admin/system-health'),
        apiRequest('/api/doctors'),
        apiRequest('/api/admin/specializations'),
        apiRequest('/api/admin/notification-failures'),
      ]);
      setHealth(healthRes);
      setDoctors(docsRes || []);
      setSpecs(specsRes || []);
      setFailures(failRes || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/doctors', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          password,
          specializationId,
          consultationFee: parseFloat(fee),
        }),
      });
      alert('Doctor created successfully!');
      setName('');
      setEmail('');
      loadAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to create doctor');
    }
  };

  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveResult(null);
    try {
      const res = await apiRequest(`/api/doctors/${leaveDoctorId}/leave`, {
        method: 'POST',
        body: JSON.stringify({
          doctorId: leaveDoctorId,
          startDate: leaveStartDate,
          endDate: leaveEndDate,
          reason: leaveReason,
        }),
      });
      setLeaveResult(res);
      loadAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to add leave');
    }
  };

  const chartData = [
    { name: 'Doctors', count: health?.counts?.doctors || 0 },
    { name: 'Patients', count: health?.counts?.patients || 0 },
    { name: 'Appointments', count: health?.counts?.appointments || 0 },
    { name: 'Notif Failures', count: health?.counts?.failedNotifications || 0 },
  ];

  return (
    <div className="space-y-8">
      {/* Metrics Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-xs border border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900">System Administration & Doctor Config</h1>
          <p className="text-xs text-slate-500 mt-1">Platform metrics, doctor onboarding, leave management, and notification logs</p>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading admin metrics...</div>
      ) : (
        <>
          {/* Stat Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-xs font-semibold text-slate-500">Doctors</span>
              <div className="text-2xl font-black text-slate-900 mt-1">{health?.counts?.doctors || 0}</div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-xs font-semibold text-slate-500">Patients</span>
              <div className="text-2xl font-black text-slate-900 mt-1">{health?.counts?.patients || 0}</div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-xs font-semibold text-slate-500">Appointments</span>
              <div className="text-2xl font-black text-cyan-600 mt-1">{health?.counts?.appointments || 0}</div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-xs font-semibold text-slate-500">Notification Failures</span>
              <div className="text-2xl font-black text-rose-600 mt-1">{health?.counts?.failedNotifications || 0}</div>
            </div>
          </div>

          {/* Recharts System Metrics */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Platform Activity Overview</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Create Doctor Form */}
            <form onSubmit={handleCreateDoctor} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-600" /> Create Doctor Account
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Doctor Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Dr. Alice Smith"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alice@healthcare.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Specialization</label>
                  <select
                    required
                    value={specializationId}
                    onChange={(e) => setSpecializationId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="">Select Specialization</option>
                    {specs.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Consultation Fee ($)</label>
                  <input
                    type="number"
                    required
                    value={fee}
                    onChange={(e) => setFee(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg text-xs font-bold transition"
              >
                Create Doctor
              </button>
            </form>

            {/* Doctor Leave Management */}
            <form onSubmit={handleAddLeave} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" /> Doctor Leave & Conflict Resolution
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Doctor</label>
                <select
                  required
                  value={leaveDoctorId}
                  onChange={(e) => setLeaveDoctorId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="">Select Doctor</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>Dr. {d.user.name} ({d.specialization.name})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={leaveEndDate}
                    onChange={(e) => setLeaveEndDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
                <input
                  type="text"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="e.g. Annual Medical Conference"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition"
              >
                Add Doctor Leave & Trigger Conflict Workflow
              </button>

              {leaveResult && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1">
                  <strong>Leave Scheduled!</strong>
                  <p>Affected appointments flagged for reschedule: <strong>{leaveResult.affectedAppointmentsCount}</strong></p>
                </div>
              )}
            </form>
          </div>
        </>
      )}
    </div>
  );
};

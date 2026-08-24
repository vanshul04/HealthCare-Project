import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { CareTimeline } from '../components/CareTimeline';
import { PreparationScoreBadge } from '../components/PreparationScoreBadge';
import { BookingModal } from '../components/BookingModal';
import { Search, Calendar, Stethoscope, Clock, FileText, Pill, AlertTriangle, ShieldCheck, Sparkles } from 'lucide-react';

export const PatientDashboard: React.FC = () => {
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppt, setSelectedAppt] = useState<any | null>(null);

  const fetchAppointments = async () => {
    try {
      const data = await apiRequest('/api/appointments');
      setAppointments(data || []);
      if (data && data.length > 0 && !selectedAppt) {
        // fetch full detail of first appointment
        const fullDetail = await apiRequest(`/api/appointments/${data[0].id}`);
        setSelectedAppt(fullDetail);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const handleSelectAppt = async (id: string) => {
    try {
      const fullDetail = await apiRequest(`/api/appointments/${id}`);
      setSelectedAppt(fullDetail);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-xs border border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Patient Care Portal</h1>
          <p className="text-xs text-slate-500 mt-1">Manage your appointments, symptoms, and AI-powered care summaries</p>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading appointments...</div>
      ) : appointments.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl text-center border border-slate-200 space-y-3">
          <Calendar className="w-12 h-12 text-cyan-500 mx-auto opacity-50" />
          <h3 className="text-base font-bold text-slate-800">No Appointments Scheduled</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            You don't have any appointments yet. Search our top specialists and schedule your first visit.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: List of Appointments */}
          <div className="lg:col-span-1 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Your Appointments</h3>
            <div className="space-y-2">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  onClick={() => handleSelectAppt(appt.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedAppt?.id === appt.id
                      ? 'bg-cyan-50/70 border-cyan-400 shadow-sm'
                      : 'bg-white hover:bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">Dr. {appt.doctor.user.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        appt.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : appt.status === 'COMPLETED'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {appt.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                    <Stethoscope className="w-3.5 h-3.5 text-cyan-600" />
                    <span>{appt.doctor.specialization.name}</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-2 font-mono flex items-center justify-between">
                    <span>{new Date(appt.startTime).toLocaleDateString()}</span>
                    <span>{new Date(appt.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Appointment Detail & Care Timeline */}
          {selectedAppt && (
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 space-y-4">
                <div className="flex items-start justify-between pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Dr. {selectedAppt.doctor.user.name}</h2>
                    <p className="text-xs text-slate-500">{selectedAppt.doctor.specialization.name} • Fee: ${selectedAppt.doctor.consultationFee}</p>
                  </div>
                  {selectedAppt.preparationScore && (
                    <PreparationScoreBadge preparationScore={selectedAppt.preparationScore} />
                  )}
                </div>

                {/* Pre-visit AI Summary Card */}
                {selectedAppt.preVisitSummary && (
                  <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-indigo-600" /> AI Pre-Visit Triage Summary
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          selectedAppt.preVisitSummary.urgency === 'High'
                            ? 'bg-rose-100 text-rose-800 border border-rose-300'
                            : selectedAppt.preVisitSummary.urgency === 'Medium'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Urgency Indicator: {selectedAppt.preVisitSummary.urgency}
                      </span>
                    </div>

                    <div className="text-xs text-indigo-950">
                      <strong>Chief Complaint:</strong> {selectedAppt.preVisitSummary.chiefComplaint}
                    </div>

                    {selectedAppt.preVisitSummary.suggestedQuestions && (
                      <div className="pt-2 border-t border-indigo-200/60">
                        <span className="text-[11px] font-bold text-indigo-900 block mb-1">Suggested Consultation Questions:</span>
                        <ul className="list-disc pl-4 text-xs text-indigo-800 space-y-1">
                          {selectedAppt.preVisitSummary.suggestedQuestions.map((q: string, idx: number) => (
                            <li key={idx}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Clinical Post-Visit & Prescription */}
                {selectedAppt.visit && (
                  <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
                    <h4 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-emerald-600" /> Doctor Clinical Summary & Prescription
                    </h4>
                    <p className="text-xs text-emerald-950">
                      <strong>Diagnosis:</strong> {selectedAppt.visit.diagnosis || 'Routine Checkup'}
                    </p>
                    <p className="text-xs text-emerald-900 italic bg-white p-2.5 rounded border border-emerald-100">
                      "{selectedAppt.visit.clinicalNotes}"
                    </p>

                    {selectedAppt.visit.postVisitSummary && (
                      <div className="pt-2 border-t border-emerald-200">
                        <span className="text-xs font-bold text-emerald-900">Patient-Friendly Explanation:</span>
                        <p className="text-xs text-emerald-900 mt-1">{selectedAppt.visit.postVisitSummary.summary}</p>
                      </div>
                    )}

                    {selectedAppt.visit.prescription?.medications?.length > 0 && (
                      <div className="pt-2 border-t border-emerald-200 space-y-2">
                        <span className="text-xs font-bold text-emerald-900 flex items-center gap-1">
                          <Pill className="w-3.5 h-3.5" /> Prescribed Medications:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {selectedAppt.visit.prescription.medications.map((m: any, idx: number) => (
                            <div key={idx} className="bg-white p-2.5 rounded border border-emerald-200 text-xs">
                              <strong className="text-emerald-950 block">{m.medicationName}</strong>
                              <span className="text-slate-600">{m.dosage} • {m.frequency}</span>
                              <span className="text-slate-400 block text-[10px] mt-0.5">Duration: {m.duration}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Care Timeline */}
              {selectedAppt.careTimeline && (
                <CareTimeline events={selectedAppt.careTimeline} />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const FindDoctorsPage: React.FC = () => {
  const [doctors, setDoctors] = useState<any[]>([]);
  const [specs, setSpecs] = useState<any[]>([]);
  const [selectedSpec, setSelectedSpec] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [bookingDoctor, setBookingDoctor] = useState<any | null>(null);

  useEffect(() => {
    apiRequest('/api/admin/specializations').then(setSpecs).catch(console.error);
  }, []);

  const loadDoctors = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (selectedSpec) query.append('specializationId', selectedSpec);
      if (search) query.append('search', search);
      const data = await apiRequest(`/api/doctors?${query.toString()}`);
      setDoctors(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, [selectedSpec, search]);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Find Specialists & Book</h1>

        {/* Search & Filter Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctors by name..."
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <select
            value={selectedSpec}
            onChange={(e) => setSelectedSpec(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
          >
            <option value="">All Specializations</option>
            {specs.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Doctors Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Searching doctors...</div>
      ) : doctors.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
          No doctors found matching your query.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {doctors.map((doc) => (
            <div key={doc.id} className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 flex flex-col justify-between space-y-4 hover:shadow-md transition">
              <div>
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200">
                    {doc.specialization.name}
                  </span>
                  <span className="text-xs font-bold text-emerald-700">${doc.consultationFee}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-3">Dr. {doc.user.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-3 leading-relaxed">{doc.bio || 'Experienced specialist committed to patient health and comprehensive diagnosis.'}</p>
              </div>

              <button
                onClick={() => setBookingDoctor(doc)}
                className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Calendar className="w-4 h-4" /> Book Appointment
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Booking Modal */}
      {bookingDoctor && (
        <BookingModal
          doctor={bookingDoctor}
          onClose={() => setBookingDoctor(null)}
          onSuccess={() => {
            setBookingDoctor(null);
            alert('Appointment successfully booked!');
          }}
        />
      )}
    </div>
  );
};

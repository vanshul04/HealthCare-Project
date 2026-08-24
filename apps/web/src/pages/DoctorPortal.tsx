import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { PreparationScoreBadge } from '../components/PreparationScoreBadge';
import { Stethoscope, Calendar, Clock, Sparkles, FileText, Pill, Plus, CheckCircle, AlertCircle, User } from 'lucide-react';

export const DoctorDashboard: React.FC = () => {
  const [appointments, setAppointments] = useState<any[]>([]);
  const [selectedAppt, setSelectedAppt] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Form states for clinical notes & prescription
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');

  // Prescription builder state
  const [medications, setMedications] = useState<any[]>([
    { medicationName: '', dosage: '', frequency: '', duration: '', instructions: '' },
  ]);

  const [savingNotes, setSavingNotes] = useState(false);
  const [savingRx, setSavingRx] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const fetchAppointments = async () => {
    try {
      const data = await apiRequest('/api/appointments');
      setAppointments(data || []);
      if (data && data.length > 0 && !selectedAppt) {
        loadAppointmentDetail(data[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadAppointmentDetail = async (id: string) => {
    try {
      const detail = await apiRequest(`/api/appointments/${id}`);
      setSelectedAppt(detail);
      if (detail.visit) {
        setClinicalNotes(detail.visit.clinicalNotes || '');
        setDiagnosis(detail.visit.diagnosis || '');
        if (detail.visit.prescription?.medications?.length > 0) {
          setMedications(detail.visit.prescription.medications);
        }
      } else {
        setClinicalNotes('');
        setDiagnosis('');
        setMedications([{ medicationName: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const handleSaveClinicalNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppt) return;
    setSavingNotes(true);
    setActionSuccess(null);

    try {
      await apiRequest(`/api/appointments/${selectedAppt.id}/visit`, {
        method: 'POST',
        body: JSON.stringify({ clinicalNotes, diagnosis }),
      });
      setActionSuccess('Clinical notes saved & appointment marked completed.');
      await loadAppointmentDetail(selectedAppt.id);
    } catch (err: any) {
      alert(err.message || 'Failed to save clinical notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleAddMedicationRow = () => {
    setMedications([...medications, { medicationName: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  };

  const handleUpdateMedication = (index: number, field: string, value: string) => {
    const updated = [...medications];
    updated[index][field] = value;
    setMedications(updated);
  };

  const handleSavePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppt) return;

    const validMeds = medications.filter(m => m.medicationName.trim() && m.dosage.trim());
    if (validMeds.length === 0) {
      alert('Please enter at least one valid medication with name and dosage.');
      return;
    }

    setSavingRx(true);
    setActionSuccess(null);

    try {
      await apiRequest(`/api/appointments/${selectedAppt.id}/prescription`, {
        method: 'POST',
        body: JSON.stringify({ medications: validMeds }),
      });
      setActionSuccess('Prescription saved & AI Patient-Friendly Summary generated!');
      await loadAppointmentDetail(selectedAppt.id);
    } catch (err: any) {
      alert(err.message || 'Failed to save prescription');
    } finally {
      setSavingRx(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Stethoscope className="w-6 h-6 text-cyan-600" /> Doctor Clinical Station
          </h1>
          <p className="text-xs text-slate-500 mt-1">Review AI pre-visit summaries, record clinical notes, and issue prescriptions</p>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading patient schedule...</div>
      ) : appointments.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl text-center border border-slate-200">
          <p className="text-xs text-slate-500">No scheduled appointments for your profile.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Appointments List */}
          <div className="lg:col-span-1 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Upcoming Consultations</h3>
            <div className="space-y-2">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  onClick={() => loadAppointmentDetail(appt.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedAppt?.id === appt.id
                      ? 'bg-cyan-50/70 border-cyan-400 shadow-xs'
                      : 'bg-white hover:bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{appt.patient.user.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        appt.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : appt.status === 'COMPLETED'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {appt.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono flex items-center justify-between">
                    <span>{new Date(appt.startTime).toLocaleDateString()}</span>
                    <span>{new Date(appt.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Clinical Detail & AI Triage */}
          {selectedAppt && (
            <div className="lg:col-span-2 space-y-6">
              {actionSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>{actionSuccess}</span>
                </div>
              )}

              {/* Patient Info & Preparation Score Header */}
              <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 space-y-4">
                <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <User className="w-5 h-5 text-slate-400" /> {selectedAppt.patient.user.name}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Email: {selectedAppt.patient.user.email} • Phone: {selectedAppt.patient.user.phone || 'N/A'}
                    </p>
                  </div>
                  {selectedAppt.preparationScore && (
                    <PreparationScoreBadge preparationScore={selectedAppt.preparationScore} />
                  )}
                </div>

                {/* Patient Symptoms */}
                {selectedAppt.symptomSubmission && (
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1">
                    <span className="font-bold text-slate-800">Patient Reported Symptoms:</span>
                    <p className="text-slate-700 italic">"{selectedAppt.symptomSubmission.symptomsText}"</p>
                    <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1">
                      <span>Severity: <strong>{selectedAppt.symptomSubmission.severity}</strong></span>
                      <span>Duration: <strong>{selectedAppt.symptomSubmission.symptomDuration || 'Not specified'}</strong></span>
                    </div>
                  </div>
                )}

                {/* AI Pre-Visit Triage Summary */}
                {selectedAppt.preVisitSummary && (
                  <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-indigo-600" /> AI Pre-Visit Triage Summary (Administrative prep)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          selectedAppt.preVisitSummary.urgency === 'High'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        AI-generated urgency indicator — not a diagnosis: {selectedAppt.preVisitSummary.urgency}
                      </span>
                    </div>

                    <p className="text-xs text-indigo-950">
                      <strong>Chief Complaint:</strong> {selectedAppt.preVisitSummary.chiefComplaint}
                    </p>

                    {selectedAppt.preVisitSummary.suggestedQuestions && (
                      <div className="pt-2 border-t border-indigo-200/60">
                        <span className="text-[11px] font-bold text-indigo-900 block mb-1">Suggested Questions for Consultation:</span>
                        <ul className="list-disc pl-4 text-xs text-indigo-800 space-y-1">
                          {selectedAppt.preVisitSummary.suggestedQuestions.map((q: string, idx: number) => (
                            <li key={idx}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Add Clinical Notes Form */}
              <form onSubmit={handleSaveClinicalNotes} className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-cyan-600" /> Clinical Notes & Assessment
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Diagnosis / Clinical Impression</label>
                  <input
                    type="text"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g. Mild Benign Arrhythmia / Seasonal Allergic Rhinitis"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Clinical Visit Notes *</label>
                  <textarea
                    rows={4}
                    required
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    placeholder="Enter detailed clinical notes, examination findings, and treatment plan..."
                    className="w-full p-3 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-cyan-500"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingNotes}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold shadow-xs transition"
                  >
                    {savingNotes ? 'Saving Notes...' : 'Save Clinical Notes'}
                  </button>
                </div>
              </form>

              {/* Add Prescription Builder Form */}
              <form onSubmit={handleSavePrescription} className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <Pill className="w-4 h-4 text-emerald-600" /> Prescription Builder
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddMedicationRow}
                    className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Medication
                  </button>
                </div>

                <div className="space-y-3">
                  {medications.map((m, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Medication Name</label>
                        <input
                          type="text"
                          required
                          value={m.medicationName}
                          onChange={(e) => handleUpdateMedication(idx, 'medicationName', e.target.value)}
                          placeholder="e.g. Amoxicillin"
                          className="w-full p-1.5 border border-slate-300 rounded text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Dosage</label>
                        <input
                          type="text"
                          required
                          value={m.dosage}
                          onChange={(e) => handleUpdateMedication(idx, 'dosage', e.target.value)}
                          placeholder="e.g. 500mg"
                          className="w-full p-1.5 border border-slate-300 rounded text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Frequency</label>
                        <input
                          type="text"
                          required
                          value={m.frequency}
                          onChange={(e) => handleUpdateMedication(idx, 'frequency', e.target.value)}
                          placeholder="e.g. Twice daily"
                          className="w-full p-1.5 border border-slate-300 rounded text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Duration</label>
                        <input
                          type="text"
                          required
                          value={m.duration}
                          onChange={(e) => handleUpdateMedication(idx, 'duration', e.target.value)}
                          placeholder="e.g. 7 days"
                          className="w-full p-1.5 border border-slate-300 rounded text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingRx}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-md transition flex items-center gap-2"
                  >
                    {savingRx ? 'Issuing Prescription...' : 'Issue Prescription & Generate AI Summary'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, AlertCircle, CheckCircle, ShieldAlert, Sparkles, UserCheck } from 'lucide-react';
import { apiRequest } from '../api/client';

interface Doctor {
  id: string;
  user: { name: string; email: string };
  specialization: { name: string };
  consultationFee: number;
  slotDurationMinutes: number;
}

interface Slot {
  startTime: string;
  endTime: string;
  available: boolean;
  reason?: string;
}

interface BookingModalProps {
  doctor: Doctor;
  onClose: () => void;
  onSuccess: (appointment: any) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({ doctor, onClose, onSuccess }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);

  // Symptoms state
  const [symptomsText, setSymptomsText] = useState('');
  const [severity, setSeverity] = useState<'Mild' | 'Moderate' | 'Severe'>('Moderate');
  const [symptomDuration, setSymptomDuration] = useState('');

  // Hold State & Countdown
  const [holdId, setHoldId] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch slots when doctor or date changes
  useEffect(() => {
    if (doctor.id && selectedDate) {
      setLoadingSlots(true);
      apiRequest(`/api/doctors/${doctor.id}/availability?date=${selectedDate}`)
        .then((data) => setSlots(data.slots || []))
        .catch((err) => setBookingError(err.message))
        .finally(() => setLoadingSlots(false));
    }
  }, [doctor.id, selectedDate]);

  // Hold Timer countdown effect
  useEffect(() => {
    if (!holdExpiresAt) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((holdExpiresAt - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) {
        setHoldId(null);
        setHoldExpiresAt(null);
        setBookingError('Slot hold expired. Please select a time slot again.');
        setStep(1);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [holdExpiresAt]);

  const handleSelectSlot = async (slot: Slot) => {
    try {
      setBookingError(null);
      setSelectedSlot(slot);
      // Attempt slot hold
      const holdRes = await apiRequest('/api/appointments/holds', {
        method: 'POST',
        body: JSON.stringify({ doctorId: doctor.id, startTime: slot.startTime }),
      });
      setHoldId(holdRes.holdId);
      const expiresMs = new Date(holdRes.expiresAt).getTime();
      setHoldExpiresAt(expiresMs);
      setTimeLeft(Math.floor((expiresMs - Date.now()) / 1000));
      setStep(2);
    } catch (err: any) {
      setBookingError(err.message || 'Slot is unavailable. Please choose another time.');
    }
  };

  const handleProceedToReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!symptomsText.trim() || symptomsText.trim().length < 5) {
      setBookingError('Please enter at least 5 characters describing your symptoms.');
      return;
    }
    setBookingError(null);
    setStep(3);
  };

  const handleConfirmBooking = async () => {
    if (!selectedSlot) return;
    setIsSubmitting(true);
    setBookingError(null);

    try {
      const appt = await apiRequest('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          holdId,
          doctorId: doctor.id,
          startTime: selectedSlot.startTime,
          symptomsText,
          severity,
          symptomDuration,
        }),
      });

      setStep(4);
      setTimeout(() => {
        onSuccess(appt);
      }, 2000);
    } catch (err: any) {
      setBookingError(err.message || 'Booking failed. This slot may have just been taken.');
      if (err.code === 'SLOT_UNAVAILABLE' || err.code === 'DOCTOR_ON_LEAVE') {
        setStep(1);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Calendar className="w-5 h-5 text-cyan-400" /> Book Appointment
            </h3>
            <p className="text-xs text-slate-400">Dr. {doctor.user.name} • {doctor.specialization.name}</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="bg-slate-100 px-6 py-2 border-b border-slate-200 flex items-center justify-between text-xs font-medium text-slate-600">
          <div className={`flex items-center gap-1 ${step >= 1 ? 'text-cyan-700 font-bold' : ''}`}>1. Slot</div>
          <div>→</div>
          <div className={`flex items-center gap-1 ${step >= 2 ? 'text-cyan-700 font-bold' : ''}`}>2. Symptoms</div>
          <div>→</div>
          <div className={`flex items-center gap-1 ${step >= 3 ? 'text-cyan-700 font-bold' : ''}`}>3. Review</div>
          <div>→</div>
          <div className={`flex items-center gap-1 ${step === 4 ? 'text-emerald-700 font-bold' : ''}`}>4. Confirm</div>

          {holdId && step < 4 && (
            <div className="ml-auto flex items-center gap-1.5 px-2.5 py-1 bg-amber-100 text-amber-900 rounded-md font-mono text-[11px] border border-amber-300">
              <Clock className="w-3.5 h-3.5 animate-pulse text-amber-700" />
              <span>Hold: {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {bookingError && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>{bookingError}</div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Select Date</label>
                <input
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">Available Time Slots</label>
                {loadingSlots ? (
                  <div className="py-8 text-center text-xs text-slate-400">Loading availability...</div>
                ) : slots.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
                    No slots available on this date. Please pick another date.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto p-1">
                    {slots.map((s, idx) => (
                      <button
                        key={idx}
                        disabled={!s.available}
                        onClick={() => handleSelectSlot(s)}
                        className={`p-2.5 rounded-lg border text-xs font-semibold text-center transition-all cursor-pointer ${
                          !s.available
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                            : 'bg-cyan-50/50 hover:bg-cyan-600 hover:text-white border-cyan-200 text-cyan-900'
                        }`}
                      >
                        {new Date(s.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <form onSubmit={handleProceedToReview} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Describe Symptoms / Reason for Visit *
                </label>
                <textarea
                  rows={4}
                  required
                  value={symptomsText}
                  onChange={(e) => setSymptomsText(e.target.value)}
                  placeholder="e.g. Experiencing mild persistent headache for 3 days and slight dizziness..."
                  className="w-full p-3 border border-slate-300 rounded-lg text-xs focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  * Note: AI assistant will summarize your symptoms into a triage report for Dr. {doctor.user.name}.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Severity</label>
                  <select
                    value={severity}
                    onChange={(e: any) => setSeverity(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="Mild">Mild</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Severe">Severe</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (Optional)</label>
                  <input
                    type="text"
                    value={symptomDuration}
                    onChange={(e) => setSymptomDuration(e.target.value)}
                    placeholder="e.g., 3 days, 2 weeks"
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg text-xs font-semibold"
                >
                  Proceed to Review
                </button>
              </div>
            </form>
          )}

          {step === 3 && selectedSlot && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Appointment Summary</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-slate-400">Doctor:</span> <strong className="text-slate-800">Dr. {doctor.user.name}</strong></div>
                  <div><span className="text-slate-400">Specialization:</span> <span className="text-slate-700">{doctor.specialization.name}</span></div>
                  <div><span className="text-slate-400">Date:</span> <span className="text-slate-700">{new Date(selectedSlot.startTime).toLocaleDateString()}</span></div>
                  <div><span className="text-slate-400">Time:</span> <span className="text-slate-700">{new Date(selectedSlot.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
                  <div><span className="text-slate-400">Fee:</span> <span className="text-emerald-700 font-semibold">${doctor.consultationFee}</span></div>
                  <div><span className="text-slate-400">Timezone:</span> <span className="text-slate-700">{Intl.DateTimeFormat().resolvedOptions().timeZone}</span></div>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <span className="text-xs font-semibold text-slate-700">Symptoms:</span>
                  <p className="text-xs text-slate-600 mt-1 italic bg-white p-2 rounded border border-slate-100">{symptomsText}</p>
                </div>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-800 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" /> Cancellation Policy & Medical Notice
                </div>
                <p>Appointments can be rescheduled or cancelled up to 2 hours prior to start time without fee. AI triage summary is for preparation only and does not constitute a medical diagnosis.</p>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  onClick={handleConfirmBooking}
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-md flex items-center gap-2"
                >
                  {isSubmitting ? 'Confirming...' : 'Confirm Appointment'}
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="py-8 text-center space-y-3">
              <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto animate-bounce" />
              <h3 className="text-lg font-bold text-slate-800">Appointment Booked!</h3>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                Your appointment is confirmed. AI pre-visit summary is being generated for Dr. {doctor.user.name}.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

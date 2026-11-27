import { useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import {
  ClassSection,
  TabId,
  TeacherPreferences,
  TeacherProfile,
  UserRole,
} from '../types';

interface ProfileScreenProps {
  teacher: TeacherProfile;
  role: UserRole;
  signedInGmail: string;
  onSignOut: () => void;
  classes: ClassSection[];
  preferences: TeacherPreferences;
  onTogglePreference: (key: keyof TeacherPreferences) => void;
  onNavigate: (tab: TabId) => void;
  onResetDemoData: () => void;
}

export function ProfileScreen({
  teacher,
  role,
  signedInGmail,
  onSignOut,
  classes,
  preferences,
  onTogglePreference,
  onNavigate,
  onResetDemoData,
}: ProfileScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const casualRemaining = teacher.casualLeaveTotal - teacher.casualLeaveUsed;
  const casualPct = Math.round((casualRemaining / teacher.casualLeaveTotal) * 100);
  const medicalRemaining = teacher.medicalLeaveTotal - teacher.medicalLeaveUsed;
  const medicalPct = Math.round((medicalRemaining / teacher.medicalLeaveTotal) * 100);

  const canAccessSchoolLeaveModule = role === 'headmaster' || role === 'teacher';
  const roleLabel =
    role === 'super-admin'
      ? 'Super Admin (Global Command)'
      : role === 'admin'
        ? 'Admin (Scoped Cluster)'
        : role === 'headmaster'
          ? 'Principal / Headmaster (School Scope)'
          : 'Teacher (Classroom Portal)';

  return (
    <div className="space-y-5">
      {/* Identity Hero Card */}
      <section className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-outline-variant/50 shrink-0 shadow-[0_4px_10px_rgba(6,95,70,0.18)]">
            <SafeImage
              src={teacher.photoUrl}
              alt={teacher.name}
              fallbackText={teacher.name}
            />
          </div>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-primary">
              {teacher.employeeId} · {teacher.bps} · Pers #{teacher.personnelNumber}
            </p>
            <h1 className="font-display text-[22px] font-bold text-on-surface tracking-tight">
              {teacher.name}
            </h1>
            <p className="text-[13px] text-on-surface-variant mt-0.5">
              {teacher.designation} · {teacher.schoolName}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-wrap">
          <div className="px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[12px]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Locked Gmail Session
            </p>
            <p className="font-mono font-semibold text-primary">{signedInGmail}</p>
            <p className="text-[11px] text-on-surface-variant">{roleLabel}</p>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary inline-flex items-center gap-1.5 min-h-[44px]"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
            <span>Sign Out / Switch Gmail Account</span>
          </button>

          <div className="flex items-center gap-2 text-[12px] font-semibold text-primary bg-surface-container-low px-3.5 py-2 rounded-xl min-h-[44px]">
            <span className="material-symbols-outlined text-[18px]">verified_user</span>
            <span>{teacher.biometricStatus}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Service Credentials & Leave Balances */}
        <div className="lg:col-span-7 space-y-5">
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Service &amp; EMIS Assignment
              </h2>
              {canAccessSchoolLeaveModule && (
                <button
                  type="button"
                  onClick={() => onNavigate('leave-audit')}
                  className="text-[12px] font-semibold text-primary hover:underline"
                >
                  Open Personnel E-File
                </button>
              )}
            </div>

            <dl className="divide-y divide-outline-variant/30 text-[13px]">
              <div className="px-5 py-3 flex items-center justify-between gap-4">
                <dt className="text-on-surface-variant">Assigned Institution</dt>
                <dd className="font-semibold text-on-surface text-right">
                  {teacher.schoolName} (EMIS {teacher.emisCode})
                </dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4">
                <dt className="text-on-surface-variant">District / Tehsil</dt>
                <dd className="font-medium text-on-surface text-right">
                  {teacher.district} · {teacher.tehsil}
                </dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4">
                <dt className="text-on-surface-variant">CNIC Number</dt>
                <dd className="font-mono font-medium text-on-surface tabular-nums text-right">
                  {teacher.cnic}
                </dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4">
                <dt className="text-on-surface-variant">Academic Qualification</dt>
                <dd className="font-medium text-on-surface text-right">{teacher.qualification}</dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4">
                <dt className="text-on-surface-variant">Date of Joining</dt>
                <dd className="font-medium text-on-surface tabular-nums text-right">
                  {teacher.joiningDate}
                </dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4">
                <dt className="text-on-surface-variant">Teaching / Admin Scope</dt>
                <dd className="font-medium text-on-surface tabular-nums text-right">
                  {classes.length} Active Sections · AY 2025–26
                </dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4">
                <dt className="text-on-surface-variant">Authenticated Gmail</dt>
                <dd className="font-mono font-medium text-primary text-right">{signedInGmail}</dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-4">
                <dt className="text-on-surface-variant">Contact Phone</dt>
                <dd className="font-mono font-medium text-on-surface tabular-nums text-right">
                  {teacher.phone}
                </dd>
              </div>
            </dl>
          </section>

          <section className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[17px] font-bold text-on-surface">
                  Leave Entitlement Balance
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  AY 2025–26 · Synchronized with HRMIS
                </p>
              </div>
              {canAccessSchoolLeaveModule && (
                <button
                  type="button"
                  onClick={() => onNavigate('leave-audit')}
                  className="text-[12px] font-semibold text-primary hover:underline"
                >
                  Manage Leaves
                </button>
              )}
            </div>

            <div className="space-y-3.5 tabular-nums">
              <div>
                <div className="flex items-center justify-between text-[13px] mb-1.5">
                  <span className="font-medium text-on-surface">Casual Leave</span>
                  <span className="font-semibold text-primary">
                    {casualRemaining} remaining of {teacher.casualLeaveTotal}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary-container transition-all duration-300"
                    style={{ width: `${casualPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[13px] mb-1.5">
                  <span className="font-medium text-on-surface">Medical Leave</span>
                  <span className="font-semibold text-primary">
                    {medicalRemaining} remaining of {teacher.medicalLeaveTotal}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary-container transition-all duration-300"
                    style={{ width: `${medicalPct}%` }}
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Preferences & Ledger Controls */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Portal Preferences
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Configure institutional alerts and roll-call behavior
              </p>
            </div>

            <div className="divide-y divide-outline-variant/30">
              <PreferenceRow
                title="Attendance Cutoff Alerts"
                description="Remind at 11:30 AM if any scheduled roll call is unsubmitted."
                checked={preferences.attendanceCutoffAlert}
                onToggle={() => onTogglePreference('attendanceCutoffAlert')}
              />
              <PreferenceRow
                title="EMIS Marks Deadlines"
                description="Highlight upcoming term freeze dates in notifications."
                checked={preferences.marksDeadlineReminder}
                onToggle={() => onTogglePreference('marksDeadlineReminder')}
              />
              <PreferenceRow
                title="District Circulars"
                description="Receive School Education Department circulars immediately."
                checked={preferences.districtCircularsPush}
                onToggle={() => onTogglePreference('districtCircularsPush')}
              />
              <PreferenceRow
                title="Auto-Advance Roll Call"
                description="Scroll to next student automatically after marking status."
                checked={preferences.autoAdvanceRollCall}
                onToggle={() => onTogglePreference('autoAdvanceRollCall')}
              />
            </div>
          </section>

          <section className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] space-y-3">
            <h2 className="font-display text-[16px] font-bold text-on-surface">
              Local Ledger Storage
            </h2>
            <p className="text-[12px] text-on-surface-variant leading-relaxed">
              Your attendance entries, marks ledgers, NSB vouchers, certificates, and audit trail
              are automatically saved locally on this device.
            </p>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-surface-container-low text-on-surface text-[13px] font-semibold hover:bg-surface-container transition-colors min-h-[44px]"
              >
                Restore Initial Sample Data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData();
                    setConfirmReset(false);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-error text-on-error text-[12px] font-semibold min-h-[44px]"
                >
                  Confirm Reset
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function PreferenceRow({
  title,
  description,
  checked,
  onToggle,
}: {
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="px-5 py-3.5 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-on-surface">{title}</p>
        <p className="text-[12px] text-on-surface-variant mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={onToggle}
        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-primary ${
          checked ? 'bg-primary-container' : 'bg-outline-variant'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  ClassSection,
  SchoolContext,
  TimetableSlot,
  UserRole,
} from '../types';

interface TimetableScreenProps {
  school: SchoolContext;
  classes: ClassSection[];
  slots: TimetableSlot[];
  role: UserRole;
  onAddSlot: (slot: Omit<TimetableSlot, 'id'>) => void;
  onCopyDaySlots?: (sourceDay: TimetableSlot['day'], targetDay: TimetableSlot['day'], classId: string) => void;
  onDeleteSlot: (slotId: string) => void;
  onOpenAudit?: () => void;
  onShowToast: (msg: string) => void;
}

const DAYS: TimetableSlot['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PERIOD_TIMES: Record<number, string> = {
  1: '08:15 – 09:00',
  2: '09:05 – 09:50',
  3: '10:05 – 10:50',
  4: '10:55 – 11:40',
  5: '11:45 – 12:30',
  6: '12:35 – 01:20',
};

const FACULTY_OPTIONS = [
  { name: 'Muhammad Ali', empId: 'EMP-8842', subject: 'Mathematics' },
  { name: 'Dr. Kamran Rashid', empId: 'EMP-7710', subject: 'General Science' },
  { name: 'Sadia Parveen', empId: 'EMP-6192', subject: 'English' },
  { name: 'Imran Qureshi', empId: 'EMP-5401', subject: 'Urdu' },
  { name: 'Bilal Ahmed', empId: 'EMP-9021', subject: 'Computer Science' },
  { name: 'Qari Abdul Rehman', empId: 'EMP-4420', subject: 'Islamiyat / Ethics' },
];

export function TimetableScreen({
  school,
  classes,
  slots,
  role,
  onAddSlot,
  onCopyDaySlots,
  onDeleteSlot,
  onOpenAudit,
  onShowToast,
}: TimetableScreenProps) {
  const [selectedDay, setSelectedDay] = useState<TimetableSlot['day']>('Thu');
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0].id);
  const [viewMode, setViewMode] = useState<'class' | 'teacher'>('class');
  const [layoutMode, setLayoutMode] = useState<'timeline' | 'weekly'>('timeline');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('EMP-8842');
  const [modalOpen, setModalOpen] = useState(false);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copyTargetDay, setCopyTargetDay] = useState<TimetableSlot['day']>('Tue');

  // Modal form state
  const [formPeriod, setFormPeriod] = useState<number>(3);
  const [formClassId, setFormClassId] = useState<string>('8-B');
  const [formTeacherEmpId, setFormTeacherEmpId] = useState<string>('EMP-8842');
  const [formSubject, setFormSubject] = useState<string>('Mathematics');
  const [formRoom, setFormRoom] = useState<string>('Room 14');
  const [formType, setFormType] = useState<TimetableSlot['slotType']>('regular');

  // Detect any global conflicts across all slots
  const globalConflicts = useMemo(() => {
    const conflicts: { id: string; reason: string }[] = [];
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const a = slots[i];
        const b = slots[j];
        if (a.day === b.day && a.period === b.period) {
          if (a.teacherEmpId === b.teacherEmpId) {
            conflicts.push({
              id: `${a.id}-${b.id}-t`,
              reason: `${a.day} P${a.period}: ${a.teacherName} double-booked (${a.classId} & ${b.classId})`,
            });
          }
          if (a.room.toLowerCase() === b.room.toLowerCase()) {
            conflicts.push({
              id: `${a.id}-${b.id}-r`,
              reason: `${a.day} P${a.period}: ${a.room} double-booked (${a.classId} & ${b.classId})`,
            });
          }
        }
      }
    }
    return conflicts;
  }, [slots]);

  // Live candidate conflict check inside Assign Slot modal
  const modalCollision = useMemo(() => {
    const teacher = FACULTY_OPTIONS.find((f) => f.empId === formTeacherEmpId);
    const matches = slots.filter((s) => s.day === selectedDay && s.period === formPeriod);
    const sameClass = matches.find((s) => s.classId === formClassId);
    if (sameClass) {
      return `Class ${formClassId} already has ${sameClass.subject} in Period ${formPeriod} on ${selectedDay}.`;
    }
    const sameTeacher = matches.find((s) => s.teacherEmpId === formTeacherEmpId);
    if (sameTeacher) {
      return `Teacher Conflict: ${teacher?.name ?? formTeacherEmpId} is already teaching Class ${sameTeacher.classId} (${sameTeacher.room}) during ${selectedDay} Period ${formPeriod}.`;
    }
    const sameRoom = matches.find(
      (s) => s.room.trim().toLowerCase() === formRoom.trim().toLowerCase()
    );
    if (sameRoom) {
      return `Room Conflict: ${formRoom} is already occupied by Class ${sameRoom.classId} (${sameRoom.teacherName}) during ${selectedDay} Period ${formPeriod}.`;
    }
    return null;
  }, [slots, selectedDay, formPeriod, formClassId, formTeacherEmpId, formRoom]);

  const filteredSlots = useMemo(() => {
    if (viewMode === 'class') {
      return slots
        .filter((s) => s.day === selectedDay && s.classId === selectedClassId)
        .sort((a, b) => a.period - b.period);
    }
    return slots
      .filter((s) => s.day === selectedDay && s.teacherEmpId === selectedTeacherId)
      .sort((a, b) => a.period - b.period);
  }, [slots, viewMode, selectedDay, selectedClassId, selectedTeacherId]);

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (role === 'teacher') {
      onShowToast('RBAC Restriction: Principal (HM) Gmail session required to lock timetable changes');
      return;
    }
    if (modalCollision) {
      onShowToast('Cannot lock slot while an active room or teacher conflict exists');
      return;
    }
    const teacher = FACULTY_OPTIONS.find((f) => f.empId === formTeacherEmpId) ?? FACULTY_OPTIONS[0];
    onAddSlot({
      day: selectedDay,
      classId: formClassId,
      period: formPeriod,
      time: PERIOD_TIMES[formPeriod] ?? '08:15 – 09:00',
      subject: formSubject.trim() || teacher.subject,
      teacherName: teacher.name,
      teacherEmpId: teacher.empId,
      room: formRoom.trim() || 'Room 14',
      slotType: formType,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="no-print flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-on-surface-variant">
            {school.name} · EMIS {school.emisCode} · {school.academicYear}
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            Master Timetable &amp; Conflict Engine
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenAudit && (
            <button
              type="button"
              onClick={onOpenAudit}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-on-surface text-[12px] font-semibold hover:bg-surface-container-low min-h-[44px] inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[17px]">history</span>
              <span>Audit Log</span>
            </button>
          )}
          {onCopyDaySlots && viewMode === 'class' && (
            <button
              type="button"
              onClick={() => setCopyModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-on-surface text-[12px] font-semibold hover:bg-surface-container-low min-h-[44px] inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[17px]">content_copy</span>
              <span>Copy Day</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-on-surface text-[12px] font-semibold hover:bg-surface-container-low min-h-[44px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">print</span>
            <span>Print A4 Schedule</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[44px] inline-flex items-center gap-1.5 shadow-[0_2px_6px_rgba(6,95,70,0.2)]"
          >
            <span className="material-symbols-outlined text-[17px]">add</span>
            <span>Assign Period</span>
          </button>
        </div>
      </section>

      {/* Conflict Prevention Status Bar */}
      <section
        className={`no-print rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          globalConflicts.length === 0
            ? 'bg-surface-container-lowest border-outline-variant/40'
            : 'bg-error-container/40 border-error/40'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`material-symbols-outlined text-[22px] mt-0.5 ${
              globalConflicts.length === 0 ? 'text-primary' : 'text-error'
            }`}
          >
            {globalConflicts.length === 0 ? 'verified_user' : 'warning'}
          </span>
          <div>
            <p className="text-[14px] font-bold text-on-surface">
              Conflict Prevention Engine ·{' '}
              <span className={globalConflicts.length === 0 ? 'text-primary' : 'text-error'}>
                {globalConflicts.length} Active Conflicts
              </span>
            </p>
            <p className="text-[12px] text-on-surface-variant mt-0.5">
              {globalConflicts.length === 0
                ? 'All teacher assignments and rooms (including Room 14 & IT Lab 01) are collision-free across Mon–Sat.'
                : globalConflicts[0].reason}
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono text-on-surface-variant shrink-0">
          {slots.length} Locked Slots · Morning Shift
        </span>
      </section>

      {/* Filters: Day Tabs + View Mode */}
      <section className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Day of Week"
          className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40 overflow-x-auto no-scrollbar"
        >
          {DAYS.map((day) => {
            const active = selectedDay === day;
            return (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDay(day)}
                className={`px-3.5 py-2 rounded-lg text-[12px] font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-primary-container text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
            <button
              type="button"
              onClick={() => setLayoutMode('timeline')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                layoutMode === 'timeline'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant'
              }`}
            >
              Day Timeline
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('weekly')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                layoutMode === 'weekly'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant'
              }`}
            >
              Weekly Grid
            </button>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
            <button
              type="button"
              onClick={() => setViewMode('class')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                viewMode === 'class'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant'
              }`}
            >
              By Class
            </button>
            <button
              type="button"
              onClick={() => setViewMode('teacher')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                viewMode === 'teacher'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant'
              }`}
            >
              Teacher Duty
            </button>
          </div>

          {viewMode === 'class' ? (
            <select
              aria-label="Select Class"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[13px] font-semibold text-on-surface min-h-[44px]"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.grade} {c.section} ({c.id})
                </option>
              ))}
            </select>
          ) : (
            <select
              aria-label="Select Teacher"
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[13px] font-semibold text-on-surface min-h-[44px]"
            >
              {FACULTY_OPTIONS.map((f) => (
                <option key={f.empId} value={f.empId}>
                  {f.name} ({f.empId})
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      {/* Printable Timetable Sheet: Timeline or Weekly Grid */}
      {layoutMode === 'weekly' ? (
        <section className="print-sheet bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-outline-variant/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Mon–Sat Weekly Matrix ·{' '}
                {viewMode === 'class'
                  ? `Class ${selectedClassId}`
                  : FACULTY_OPTIONS.find((f) => f.empId === selectedTeacherId)?.name}
              </h2>
              <p className="text-[12px] text-on-surface-variant tabular-nums">
                Periods 1–6 · Morning Assembly 08:00 AM · Recess 09:50 – 10:05 AM
              </p>
            </div>
            <span className="text-[11px] font-mono text-on-surface-variant">
              {school.schoolCode} · {school.academicYear}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px] tabular-nums">
              <thead>
                <tr className="bg-surface-container-low/70 border-b border-outline-variant/35 text-[11px] font-semibold text-on-surface-variant">
                  <th className="py-3 pl-5 pr-3">Period</th>
                  {DAYS.map((d) => (
                    <th key={d} className="py-3 px-3 min-w-[130px]">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25">
                {[1, 2, 3, 4, 5, 6].map((period) => (
                  <tr key={period}>
                    <td className="py-3 pl-5 pr-3 font-mono font-semibold text-primary whitespace-nowrap">
                      P{period} · {PERIOD_TIMES[period]}
                    </td>
                    {DAYS.map((d) => {
                      const match = slots.find((s) =>
                        viewMode === 'class'
                          ? s.day === d && s.period === period && s.classId === selectedClassId
                          : s.day === d && s.period === period && s.teacherEmpId === selectedTeacherId
                      );
                      return (
                        <td key={d} className="py-2.5 px-3 align-top">
                          {match ? (
                            <div className="p-2 rounded-lg bg-surface-container-low/70 border border-outline-variant/30">
                              <p className="font-semibold text-on-surface">{match.subject}</p>
                              <p className="text-[11px] text-on-surface-variant mt-0.5">
                                {viewMode === 'class' ? match.teacherName : `Class ${match.classId}`} ·{' '}
                                {match.room}
                              </p>
                            </div>
                          ) : (
                            <span className="text-outline text-[11px]">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="print-sheet bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-outline-variant/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                {selectedDay} Schedule ·{' '}
                {viewMode === 'class'
                  ? `Class ${selectedClassId}`
                  : FACULTY_OPTIONS.find((f) => f.empId === selectedTeacherId)?.name}
              </h2>
              <p className="text-[12px] text-on-surface-variant tabular-nums">
                Morning Assembly 08:00 – 08:15 AM · Recess 09:50 – 10:05 AM
                {selectedDay === 'Fri' ? ' · Jummah Dismissal 12:30 PM' : ''}
              </p>
            </div>
            <span className="text-[11px] font-mono text-on-surface-variant">
              {school.schoolCode} · {school.academicYear}
            </span>
          </div>

          {/* Statutory Assembly Strip */}
          <div className="px-5 py-2.5 bg-surface-container-low/70 border-b border-outline-variant/25 flex items-center justify-between text-[12px] text-on-surface-variant">
            <span className="font-semibold text-on-surface">08:00 – 08:15 AM · Morning Assembly &amp; Dua</span>
            <span>Main Courtyard · All Faculty</span>
          </div>

          {filteredSlots.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <span className="material-symbols-outlined text-[30px] text-outline">calendar_today</span>
              <p className="text-[14px] font-semibold text-on-surface mt-2">
                No periods scheduled for this filter
              </p>
              <p className="text-[12px] text-on-surface-variant mt-1">
                Switch day tabs (Mon or Thu have full schedules) or assign a new period.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-outline-variant/30">
              {filteredSlots.map((slot, idx) => {
                const showRecessBefore = idx > 0 && slot.period >= 3 && filteredSlots[idx - 1].period < 3;
                return (
                  <div key={slot.id}>
                    {showRecessBefore && (
                      <div className="px-5 py-2 bg-secondary-fixed/30 border-b border-outline-variant/25 flex items-center justify-between text-[12px] text-on-secondary-fixed">
                        <span className="font-semibold">09:50 – 10:05 AM · Mid-Morning Break / Recess</span>
                        <span>15 mins</span>
                      </div>
                    )}
                    <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-container-low/40">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-surface-container text-primary font-display font-bold flex flex-col items-center justify-center shrink-0 tabular-nums">
                          <span className="text-[10px] font-medium text-on-surface-variant">Period</span>
                          <span className="text-[16px] leading-tight">{slot.period}</span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-[15px] font-bold text-on-surface">{slot.subject}</h3>
                            <span className="text-[11px] font-medium text-primary">
                              · Class {slot.classId}
                            </span>
                          </div>
                          <p className="text-[12px] text-on-surface-variant mt-0.5 tabular-nums">
                            {slot.time} · {slot.teacherName} ({slot.teacherEmpId}) · {slot.room}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                          {slot.slotType}
                        </span>
                        {(role === 'headmaster' || role === 'super-admin') && (
                          <button
                            type="button"
                            onClick={() => onDeleteSlot(slot.id)}
                            aria-label={`Remove ${slot.subject} slot`}
                            className="no-print w-9 h-9 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 flex items-center justify-center"
                          >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Assign Period Modal */}
      {modalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Assign Timetable Period"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveSlot}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between">
              <div>
                <h3 className="font-display text-[18px] font-bold text-on-surface">
                  Assign Period ({selectedDay})
                </h3>
                <p className="text-[12px] text-on-surface-variant">
                  Real-time room &amp; faculty collision validation
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-5 space-y-4">
              {modalCollision && (
                <div className="p-3.5 rounded-xl bg-error-container/50 border border-error/40 text-on-error-container text-[12px] font-medium flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] text-error shrink-0">
                    gpp_bad
                  </span>
                  <span>{modalCollision}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] font-semibold text-on-surface-variant">Class</span>
                  <select
                    value={formClassId}
                    onChange={(e) => setFormClassId(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        Class {c.id}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[12px] font-semibold text-on-surface-variant">Period</span>
                  <select
                    value={formPeriod}
                    onChange={(e) => setFormPeriod(Number(e.target.value))}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((p) => (
                      <option key={p} value={p}>
                        Period {p} ({PERIOD_TIMES[p]})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Faculty</span>
                <select
                  value={formTeacherEmpId}
                  onChange={(e) => {
                    const empId = e.target.value;
                    setFormTeacherEmpId(empId);
                    const f = FACULTY_OPTIONS.find((x) => x.empId === empId);
                    if (f) setFormSubject(f.subject);
                  }}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  {FACULTY_OPTIONS.map((f) => (
                    <option key={f.empId} value={f.empId}>
                      {f.name} ({f.empId}) — {f.subject}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[12px] font-semibold text-on-surface-variant">Subject</span>
                  <input
                    type="text"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[12px] font-semibold text-on-surface-variant">Room</span>
                  <input
                    type="text"
                    value={formRoom}
                    onChange={(e) => setFormRoom(e.target.value)}
                    placeholder="Room 14"
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Slot Type</span>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as TimetableSlot['slotType'])}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  <option value="regular">Regular Lecture</option>
                  <option value="lab">Science / IT Lab</option>
                  <option value="activity">Sports / Co-Curricular</option>
                </select>
              </label>

              {role === 'teacher' && (
                <p className="text-[12px] text-secondary font-medium">
                  View-only as Teacher ({role}). Principal (HM) Gmail session required to lock timetable changes.
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-[13px] font-semibold min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(modalCollision)}
                  className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold hover:bg-primary disabled:opacity-45 min-h-[44px]"
                >
                  Lock &amp; Save Slot
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {/* Copy Day Modal */}
      {copyModalOpen && onCopyDaySlots && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Copy Day Timetable"
          onClick={() => setCopyModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-4"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              Copy {selectedDay} Schedule (Class {selectedClassId})
            </h3>
            <p className="text-[12px] text-on-surface-variant">
              Duplicates all non-conflicting periods from {selectedDay} to the selected target day.
            </p>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Target Day</span>
              <select
                value={copyTargetDay}
                onChange={(e) => setCopyTargetDay(e.target.value as TimetableSlot['day'])}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              >
                {DAYS.filter((d) => d !== selectedDay).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCopyModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onCopyDaySlots(selectedDay, copyTargetDay, selectedClassId);
                  setCopyModalOpen(false);
                }}
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Copy &amp; Verify Conflicts
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

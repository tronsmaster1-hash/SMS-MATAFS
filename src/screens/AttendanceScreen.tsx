import { useMemo, useState } from 'react';
import { ProgressRing } from '../components/ProgressRing';
import { SafeImage } from '../components/SafeImage';
import { ATTENDANCE_DATES, TODAY_DATE } from '../data/seedData';
import { AttendanceDayRecord, AttendanceStatus, ClassSection, Student } from '../types';
import {
  computeGenderAttendanceSummary,
  downloadCsv,
  safePct,
  summarizeAttendance,
} from '../utils/grading';

interface AttendanceScreenProps {
  classes: ClassSection[];
  students: Student[];
  selectedClassId: string;
  onSelectClassId: (id: string) => void;
  attendanceRecords: Record<string, AttendanceDayRecord>;
  onUpdateStatus: (
    date: string,
    classId: string,
    studentId: string,
    status: AttendanceStatus
  ) => void;
  onMarkAllPresent: (date: string, classId: string) => void;
  onSubmitAttendance: (date: string, classId: string) => void;
  onOpenRegister?: () => void;
}

export function AttendanceScreen({
  classes,
  students,
  selectedClassId,
  onSelectClassId,
  attendanceRecords,
  onUpdateStatus,
  onMarkAllPresent,
  onSubmitAttendance,
  onOpenRegister,
}: AttendanceScreenProps) {
  const [viewMode, setViewMode] = useState<'rollcall' | 'gender'>('rollcall');
  const [selectedDate, setSelectedDate] = useState(TODAY_DATE);
  const [searchQuery, setSearchQuery] = useState('');
  const [genderRosterFilter, setGenderRosterFilter] = useState<'ALL' | 'M' | 'F'>('ALL');
  const [sortByTurnoutAsc, setSortByTurnoutAsc] = useState(false);

  const activeClass = classes.find((c) => c.id === selectedClassId) ?? classes[0];
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === activeClass.id),
    [students, activeClass.id]
  );

  const recordKey = `${selectedDate}::${activeClass.id}`;
  const currentRecord = attendanceRecords[recordKey];
  const summary = summarizeAttendance(classStudents, currentRecord);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.rollNo.includes(q)
    );
  }, [classStudents, searchQuery]);

  const activeDateMeta =
    ATTENDANCE_DATES.find((d) => d.date === selectedDate) ?? ATTENDANCE_DATES[3];

  // Gender-disaggregated metrics across all classes for selectedDate
  const sectionGenderMatrix = useMemo(() => {
    const rows = classes.map((cls) => {
      const secStudents = students.filter((s) => s.classId === cls.id);
      const rec = attendanceRecords[`${selectedDate}::${cls.id}`];
      const stats = computeGenderAttendanceSummary(secStudents, rec);
      return { cls, stats };
    });
    if (sortByTurnoutAsc) {
      return [...rows].sort((a, b) => a.stats.totalPct - b.stats.totalPct);
    }
    return rows;
  }, [classes, students, attendanceRecords, selectedDate, sortByTurnoutAsc]);

  const schoolGenderTotals = useMemo(() => {
    let maleEnrolled = 0;
    let malePresent = 0;
    let femaleEnrolled = 0;
    let femalePresent = 0;
    for (const row of sectionGenderMatrix) {
      maleEnrolled += row.stats.maleEnrolled;
      malePresent += row.stats.malePresent;
      femaleEnrolled += row.stats.femaleEnrolled;
      femalePresent += row.stats.femalePresent;
    }
    const totalEnrolled = maleEnrolled + femaleEnrolled;
    const totalPresent = malePresent + femalePresent;
    const malePct = safePct(malePresent, maleEnrolled);
    const femalePct = safePct(femalePresent, femaleEnrolled);
    const totalPct = safePct(totalPresent, totalEnrolled);
    const gpi = malePct > 0 ? Number((femalePct / malePct).toFixed(2)) : 0;
    return {
      maleEnrolled,
      malePresent,
      malePct,
      femaleEnrolled,
      femalePresent,
      femalePct,
      totalEnrolled,
      totalPresent,
      totalPct,
      gpi,
    };
  }, [sectionGenderMatrix]);

  const atRiskStudents = useMemo(
    () =>
      students
        .filter((s) => s.historicalAttendancePct < 85)
        .sort((a, b) => a.historicalAttendancePct - b.historicalAttendancePct),
    [students]
  );

  const weeklyGpiTrend = useMemo(() => {
    return ATTENDANCE_DATES.map((d) => {
      let mEnr = 0;
      let mPres = 0;
      let fEnr = 0;
      let fPres = 0;
      for (const cls of classes) {
        const secStudents = students.filter((s) => s.classId === cls.id);
        const rec = attendanceRecords[`${d.date}::${cls.id}`];
        const st = computeGenderAttendanceSummary(secStudents, rec);
        mEnr += st.maleEnrolled;
        mPres += st.malePresent;
        fEnr += st.femaleEnrolled;
        fPres += st.femalePresent;
      }
      const mPct = safePct(mPres, mEnr);
      const fPct = safePct(fPres, fEnr);
      const gpi = mPct > 0 ? Number((fPct / mPct).toFixed(2)) : 0;
      return { ...d, mPct, fPct, gpi };
    });
  }, [classes, students, attendanceRecords]);

  const genderDrilldownRoster = useMemo(() => {
    const base = classStudents;
    if (genderRosterFilter === 'ALL') return base;
    return base.filter((s) => s.gender === genderRosterFilter);
  }, [classStudents, genderRosterFilter]);

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Roll No', 'Student Name', 'Gender', 'Father Name', 'B-Form', 'Class', 'Date', 'Status'],
      ...classStudents.map((s) => [
        s.rollNo,
        s.name,
        s.gender === 'F' ? 'Female' : 'Male',
        s.fatherName,
        s.bForm,
        `${activeClass.grade} ${activeClass.section}`,
        selectedDate,
        (currentRecord?.statuses[s.id] ?? 'present').toUpperCase(),
      ]),
    ];
    downloadCsv(`attendance_${activeClass.id}_${selectedDate}.csv`, rows);
  };

  const handleExportGenderGazetteCsv = () => {
    downloadCsv(`SED_ATT_03B_Gender_Disaggregated_${selectedDate}.csv`, [
      [
        'Class Section',
        'Total Enrolled',
        'Total Present',
        'Total %',
        'Boys Enrolled',
        'Boys Present',
        'Boys %',
        'Girls Enrolled',
        'Girls Present',
        'Girls %',
        'GPI',
      ],
      ...sectionGenderMatrix.map(({ cls, stats }) => [
        `${cls.grade} ${cls.section} (${cls.id})`,
        String(stats.totalEnrolled),
        String(stats.totalPresent),
        `${stats.totalPct.toFixed(2)}%`,
        String(stats.maleEnrolled),
        String(stats.malePresent),
        `${stats.malePct.toFixed(2)}%`,
        String(stats.femaleEnrolled),
        String(stats.femalePresent),
        `${stats.femalePct.toFixed(2)}%`,
        stats.femaleEnrolled > 0 ? stats.gpi.toFixed(2) : '0.00 (No Female Enrolled)',
      ]),
    ]);
  };

  return (
    <div className="space-y-5">
      {/* Screen Header & Sub-View Switcher */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight">
            {viewMode === 'rollcall'
              ? 'Daily Attendance Ledger'
              : 'Gender-Disaggregated Attendance & Parity'}
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            {activeDateMeta.label} ·{' '}
            {viewMode === 'rollcall'
              ? `${activeClass.grade} ${activeClass.section} (${activeClass.subject})`
              : `Form SED-ATT-03B · School-Wide Enrollment (${schoolGenderTotals.totalEnrolled} Students)`}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            role="tablist"
            aria-label="Attendance Views"
            className="flex items-center gap-1 p-1 bg-surface-container-low rounded-xl border border-outline-variant/40 overflow-x-auto no-scrollbar"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'rollcall'}
              onClick={() => setViewMode('rollcall')}
              className={`px-3.5 py-2 rounded-lg text-[12px] font-semibold whitespace-nowrap min-h-[40px] transition-colors ${
                viewMode === 'rollcall'
                  ? 'bg-primary-container text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Daily Roll Call
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'gender'}
              onClick={() => setViewMode('gender')}
              className={`px-3.5 py-2 rounded-lg text-[12px] font-semibold whitespace-nowrap min-h-[40px] transition-colors ${
                viewMode === 'gender'
                  ? 'bg-primary-container text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Gender &amp; Parity Analytics
            </button>
            {onOpenRegister && (
              <button
                type="button"
                onClick={onOpenRegister}
                className="px-3.5 py-2 rounded-lg text-[12px] font-semibold whitespace-nowrap min-h-[40px] text-primary hover:bg-surface-container-lowest inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[15px]">print</span>
                <span>A4 Monthly Register</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Horizontal Date Scroller (Shared across Roll Call & Gender Analytics) */}
      <section
        aria-label="Attendance Date Selector"
        className="flex items-center justify-between gap-3 flex-wrap"
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {ATTENDANCE_DATES.map((d) => {
            const isActive = d.date === selectedDate;
            const isToday = d.date === TODAY_DATE;
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelectedDate(d.date)}
                className={`min-w-[68px] px-3 py-2 rounded-xl border text-center transition-colors min-h-[56px] flex flex-col items-center justify-center shrink-0 ${
                  isActive
                    ? 'bg-primary text-on-primary border-primary shadow-xs'
                    : 'bg-surface-container-lowest text-on-surface border-outline-variant/40 hover:bg-surface-container-low'
                }`}
              >
                <span
                  className={`text-[11px] font-medium ${
                    isActive ? 'text-primary-fixed' : 'text-on-surface-variant'
                  }`}
                >
                  {d.dayShort}
                </span>
                <span className="font-display text-[16px] font-bold tabular-nums leading-tight mt-0.5">
                  {d.dayNum}
                </span>
                {isToday && (
                  <span
                    className={`text-[9px] font-semibold uppercase tracking-wider mt-0.5 ${
                      isActive ? 'text-primary-fixed' : 'text-primary'
                    }`}
                  >
                    Today
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {viewMode === 'rollcall' && (
          <div
            className="flex items-center gap-1 p-1 bg-surface-container-low rounded-xl border border-outline-variant/40 overflow-x-auto no-scrollbar"
            role="tablist"
            aria-label="Class Section Selector"
          >
            {classes.map((cls) => {
              const isSelected = cls.id === activeClass.id;
              const rec = attendanceRecords[`${selectedDate}::${cls.id}`];
              return (
                <button
                  key={cls.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectClassId(cls.id)}
                  className={`px-3.5 py-2 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors inline-flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-primary-container text-on-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span>{cls.id}</span>
                  {rec?.submittedAt && (
                    <span
                      className={`material-symbols-outlined text-[14px] ${
                        isSelected ? 'text-primary-fixed' : 'text-primary'
                      }`}
                    >
                      check_circle
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* VIEW 1: DAILY ROLL CALL */}
      {viewMode === 'rollcall' && (
        <>
          {/* Live Attendance Summary Strip */}
          <section className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <ProgressRing value={summary.ratePct} size={60} strokeWidth={5.5} />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-[17px] font-bold text-on-surface">
                      {activeClass.grade} {activeClass.section}
                    </h2>
                    {summary.submittedAt ? (
                      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary">
                        <span className="material-symbols-outlined text-[15px]">verified</span>
                        <span>Submitted · {summary.submittedAt}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-secondary">
                        <span className="material-symbols-outlined text-[15px]">pending</span>
                        <span>Draft · Not Submitted</span>
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center gap-4 text-[13px] tabular-nums flex-wrap">
                    <span className="text-on-surface-variant">
                      Total: <strong className="text-on-surface">{summary.total}</strong>
                    </span>
                    <span className="text-primary font-semibold">Present: {summary.present}</span>
                    <span className="text-error font-semibold">Absent: {summary.absent}</span>
                    <span className="text-secondary font-semibold">Late: {summary.late}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => onMarkAllPresent(selectedDate, activeClass.id)}
                  className="px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold hover:bg-surface-container transition-colors min-h-[44px] whitespace-nowrap inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[17px]">done_all</span>
                  <span>Mark All Present</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold hover:bg-surface-container transition-colors min-h-[44px] whitespace-nowrap inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[17px]">download</span>
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitAttendance(selectedDate, activeClass.id)}
                  className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold hover:bg-primary transition-colors min-h-[44px] whitespace-nowrap inline-flex items-center gap-1.5 shadow-[0_2px_6px_rgba(6,95,70,0.22)]"
                >
                  <span className="material-symbols-outlined text-[18px]">save</span>
                  <span>{summary.submittedAt ? 'Update Roll Call' : 'Submit Roll Call'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Search & Roll Call List */}
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-outline-variant/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[13px] font-semibold text-on-surface tabular-nums">
                Student Roll Call ({filteredStudents.length})
              </p>
              <div className="relative w-full sm:w-64">
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter student or roll no..."
                  aria-label="Filter roll call students"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/40 text-[13px] text-on-surface placeholder:text-outline focus:outline-2 focus:outline-primary min-h-[40px]"
                />
              </div>
            </div>

            <div className="divide-y divide-outline-variant/30">
              {filteredStudents.map((student) => {
                const status: AttendanceStatus =
                  currentRecord?.statuses[student.id] ?? 'present';
                return (
                  <div
                    key={student.id}
                    className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-surface-container-low/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-surface-container text-primary font-mono text-[12px] font-semibold flex items-center justify-center shrink-0 tabular-nums">
                        {student.rollNo}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-on-surface truncate">
                          {student.name}
                          <span className="ml-2 text-[11px] font-mono font-normal text-on-surface-variant">
                            ({student.gender === 'F' ? 'Girl' : 'Boy'})
                          </span>
                        </p>
                        <p className="text-[12px] text-on-surface-variant truncate tabular-nums">
                          s/o {student.fatherName} · {student.bForm}
                        </p>
                      </div>
                    </div>

                    {/* 3-Way Segmented Status Control (>= 44px touch height) */}
                    <div
                      className="inline-flex items-center p-1 rounded-xl bg-surface-container-low border border-outline-variant/40 shrink-0"
                      role="group"
                      aria-label={`Attendance for ${student.name}`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStatus(selectedDate, activeClass.id, student.id, 'present')
                        }
                        aria-pressed={status === 'present'}
                        className={`px-2.5 sm:px-3 min-h-[40px] rounded-lg text-[12px] font-semibold transition-colors inline-flex items-center gap-1 ${
                          status === 'present'
                            ? 'bg-primary-container text-on-primary shadow-xs'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]">check</span>
                        <span className="hidden sm:inline">Present</span>
                        <span className="sm:hidden">P</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStatus(selectedDate, activeClass.id, student.id, 'absent')
                        }
                        aria-pressed={status === 'absent'}
                        className={`px-2.5 sm:px-3 min-h-[40px] rounded-lg text-[12px] font-semibold transition-colors inline-flex items-center gap-1 ${
                          status === 'absent'
                            ? 'bg-error text-on-error shadow-xs'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]">close</span>
                        <span className="hidden sm:inline">Absent</span>
                        <span className="sm:hidden">A</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStatus(selectedDate, activeClass.id, student.id, 'late')
                        }
                        aria-pressed={status === 'late'}
                        className={`px-2.5 sm:px-3 min-h-[40px] rounded-lg text-[12px] font-semibold transition-colors inline-flex items-center gap-1 ${
                          status === 'late'
                            ? 'bg-secondary text-on-secondary shadow-xs'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]">schedule</span>
                        <span className="hidden sm:inline">Late</span>
                        <span className="sm:hidden">L</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* VIEW 2: GENDER-DISAGGREGATED ANALYTICS & GPI */}
      {viewMode === 'gender' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                School Turnout Rate
              </p>
              <p className="font-display text-[26px] font-bold text-primary mt-1">
                {schoolGenderTotals.totalPct.toFixed(1)}%
              </p>
              <p className="text-[12px] text-on-surface-variant mt-1">
                {schoolGenderTotals.totalPresent} / {schoolGenderTotals.totalEnrolled} Present
              </p>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                Boys Turnout (Male)
              </p>
              <p className="font-display text-[26px] font-bold text-on-surface mt-1">
                {schoolGenderTotals.malePct.toFixed(1)}%
              </p>
              <p className="text-[12px] text-on-surface-variant mt-1">
                {schoolGenderTotals.malePresent} / {schoolGenderTotals.maleEnrolled} Boys Present
              </p>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                Girls Turnout (Female)
              </p>
              <p className="font-display text-[26px] font-bold text-primary mt-1">
                {schoolGenderTotals.femalePct.toFixed(1)}%
              </p>
              <p className="text-[12px] text-on-surface-variant mt-1">
                {schoolGenderTotals.femalePresent} / {schoolGenderTotals.femaleEnrolled} Girls
                Present
              </p>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                Gender Parity Index (GPI)
              </p>
              <p className="font-display text-[26px] font-bold text-secondary mt-1">
                {schoolGenderTotals.gpi.toFixed(2)}
              </p>
              <p className="text-[12px] text-on-surface-variant mt-1">
                Target Parity Range: 0.95 – 1.05
              </p>
            </div>
          </section>

          {/* Weekly Parity Strip & Export Bar */}
          <section className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/40 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[17px] font-bold text-on-surface">
                  Weekly Gender Parity Trend &amp; Zero-Denominator Guard
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  Sections with 0 girls enrolled (e.g., 10-A, 9-B) safely return{' '}
                  <span className="font-mono font-semibold text-primary">0.00%</span> without NaN
                  errors.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportGenderGazetteCsv}
                className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[44px] inline-flex items-center gap-1.5 shrink-0"
              >
                <span className="material-symbols-outlined text-[17px]">download</span>
                <span>Export DEA Gazette CSV</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
              {weeklyGpiTrend.map((day) => (
                <div
                  key={day.date}
                  className={`p-3 rounded-xl border ${
                    day.date === selectedDate
                      ? 'bg-primary-fixed/25 border-primary/50'
                      : 'bg-surface-container-low/60 border-outline-variant/35'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-on-surface-variant">
                    <span>
                      {day.dayShort} {day.dayNum}
                    </span>
                    <span className="font-mono text-primary">GPI {day.gpi.toFixed(2)}</span>
                  </div>
                  <div className="mt-2 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-on-surface-variant">Boys</span>
                      <span className="font-bold text-on-surface">{day.mPct.toFixed(1)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full bg-on-surface/75 rounded-full"
                        style={{ width: `${Math.min(100, day.mPct)}%` }}
                      />
                    </div>
                    <div className="flex justify-between pt-0.5">
                      <span className="text-on-surface-variant">Girls</span>
                      <span className="font-bold text-primary">{day.fPct.toFixed(1)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.min(100, day.fPct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Class / Section Disaggregated Matrix */}
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-outline-variant/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[16px] font-bold text-on-surface">
                  Section-by-Section Disaggregated Matrix ({selectedDate})
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  Click any section row to inspect its gender-filtered student roster below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSortByTurnoutAsc((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-surface-container-low text-[12px] font-semibold text-on-surface min-h-[38px] inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[16px]">swap_vert</span>
                <span>{sortByTurnoutAsc ? 'Sorted: Lowest % First' : 'Sort by Turnout %'}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                <thead>
                  <tr className="bg-surface-container-low/70 border-b border-outline-variant/35 text-[11px] font-semibold text-on-surface-variant">
                    <th className="py-3 pl-5 pr-3">Class Section</th>
                    <th className="py-3 px-3 text-right">Enrolled</th>
                    <th className="py-3 px-3 text-right">Boys (P/E)</th>
                    <th className="py-3 px-3 text-right">Boys %</th>
                    <th className="py-3 px-3 text-right">Girls (P/E)</th>
                    <th className="py-3 px-3 text-right">Girls %</th>
                    <th className="py-3 px-3 text-right">Total %</th>
                    <th className="py-3 pl-3 pr-5 text-right">GPI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25">
                  {sectionGenderMatrix.map(({ cls, stats }) => {
                    const selected = cls.id === activeClass.id;
                    return (
                      <tr
                        key={cls.id}
                        onClick={() => onSelectClassId(cls.id)}
                        className={`cursor-pointer transition-colors ${
                          selected
                            ? 'bg-primary-fixed/20'
                            : 'hover:bg-surface-container-low/40'
                        }`}
                      >
                        <td className="py-3 pl-5 pr-3">
                          <span className="font-semibold text-on-surface">
                            {cls.grade} {cls.section}
                          </span>
                          <span className="ml-2 font-mono text-[11px] text-primary">({cls.id})</span>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold">
                          {stats.totalEnrolled}
                        </td>
                        <td className="py-3 px-3 text-right">
                          {stats.malePresent} / {stats.maleEnrolled}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold">
                          {stats.malePct.toFixed(1)}%
                        </td>
                        <td className="py-3 px-3 text-right">
                          {stats.femalePresent} / {stats.femaleEnrolled}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-primary">
                          {stats.femalePct.toFixed(1)}%
                          {stats.femaleEnrolled === 0 && (
                            <span className="ml-1 text-[10px] font-mono text-on-surface-variant">
                              (Safe 0)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-bold">{stats.totalPct.toFixed(1)}%</td>
                        <td className="py-3 pl-3 pr-5 text-right font-mono font-bold text-secondary">
                          {stats.femaleEnrolled > 0 ? stats.gpi.toFixed(2) : '0.00'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Bottom Split: Selected Section Roster Filter + At-Risk Watch */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <section className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-outline-variant/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold text-on-surface">
                  Class {activeClass.id} Disaggregated Roster ({genderDrilldownRoster.length})
                </h3>
                <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
                  {[
                    { id: 'ALL', label: 'All' },
                    { id: 'M', label: 'Boys' },
                    { id: 'F', label: 'Girls' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setGenderRosterFilter(f.id as 'ALL' | 'M' | 'F')}
                      className={`px-3 py-1 rounded-lg text-[11px] font-semibold min-h-[34px] ${
                        genderRosterFilter === f.id
                          ? 'bg-primary-container text-on-primary'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {genderDrilldownRoster.length === 0 ? (
                <div className="px-5 py-8 text-center text-[13px] text-on-surface-variant">
                  No students matching this gender filter in Class {activeClass.id}.
                </div>
              ) : (
                <div className="divide-y divide-outline-variant/25">
                  {genderDrilldownRoster.map((s) => {
                    const status = currentRecord?.statuses[s.id] ?? 'present';
                    return (
                      <div key={s.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg overflow-hidden border border-outline-variant/40 shrink-0">
                            <SafeImage
                              src={s.photoUrl}
                              alt={s.name}
                              fallbackText={s.name}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-on-surface truncate">
                              {s.name}
                            </p>
                            <p className="text-[11px] text-on-surface-variant tabular-nums">
                              Roll #{s.rollNo} · {s.gender === 'F' ? 'Female' : 'Male'} · Term Avg{' '}
                              {s.historicalAttendancePct}%
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-[12px] font-bold uppercase ${
                            status === 'present'
                              ? 'text-primary'
                              : status === 'absent'
                                ? 'text-error'
                                : 'text-secondary'
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-outline-variant/35">
                <h3 className="font-display text-[15px] font-bold text-on-surface">
                  At-Risk Retention Watch (&lt; 85%)
                </h3>
                <p className="text-[11px] text-on-surface-variant">
                  Students flagged for guardian counseling &amp; dropout prevention
                </p>
              </div>
              <div className="divide-y divide-outline-variant/25 tabular-nums">
                {atRiskStudents.map((s) => (
                  <div key={s.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-on-surface truncate">
                        {s.name} ({s.classId})
                      </p>
                      <p className="text-[11px] text-on-surface-variant truncate">
                        {s.gender === 'F' ? 'Girl' : 'Boy'} · Guardian: {s.guardianPhone}
                      </p>
                    </div>
                    <span className="text-[13px] font-bold text-error shrink-0">
                      {s.historicalAttendancePct}%
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

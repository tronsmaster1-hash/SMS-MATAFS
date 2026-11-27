import { useMemo } from 'react';
import { SafeImage } from '../components/SafeImage';
import {
  AttendanceDayRecord,
  ClassSection,
  SchoolContext,
  Student,
  TabId,
} from '../types';
import { downloadCsv } from '../utils/grading';

interface AttendanceRegisterScreenProps {
  school: SchoolContext;
  classes: ClassSection[];
  students: Student[];
  selectedClassId: string;
  onSelectClassId: (id: string) => void;
  attendanceRecords: Record<string, AttendanceDayRecord>;
  onNavigate: (tab: TabId, classId?: string) => void;
}

const SAMPLED_DAYS = [
  { label: '02', dateKey: null },
  { label: '05', dateKey: null },
  { label: '09', dateKey: null },
  { label: '12', dateKey: null },
  { label: '16', dateKey: null },
  { label: '19', dateKey: null },
  { label: '23', dateKey: '2026-11-23' },
  { label: '24', dateKey: '2026-11-24' },
  { label: '25', dateKey: '2026-11-25' },
  { label: '26', dateKey: '2026-11-26' },
];

export function AttendanceRegisterScreen({
  school,
  classes,
  students,
  selectedClassId,
  onSelectClassId,
  attendanceRecords,
  onNavigate,
}: AttendanceRegisterScreenProps) {
  const activeClass = classes.find((c) => c.id === selectedClassId) ?? classes[0];
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === activeClass.id),
    [students, activeClass.id]
  );

  const registerRows = useMemo(() => {
    return classStudents.map((student, sIdx) => {
      const cells = SAMPLED_DAYS.map((day, dIdx) => {
        if (day.dateKey) {
          const rec = attendanceRecords[`${day.dateKey}::${activeClass.id}`];
          const st = rec?.statuses[student.id] ?? 'present';
          return st === 'present' ? 'P' : st === 'absent' ? 'A' : 'L';
        }
        // Deterministic statutory prior-week sample consistent with historicalAttendancePct
        if (student.historicalAttendancePct < 80 && (sIdx + dIdx) % 4 === 0) return 'A';
        if (student.historicalAttendancePct < 90 && (sIdx + dIdx) % 7 === 0) return 'L';
        return 'P';
      });
      const pCount = cells.filter((c) => c === 'P').length;
      const aCount = cells.filter((c) => c === 'A').length;
      const lCount = cells.filter((c) => c === 'L').length;
      const pct = Math.round(((pCount + lCount) / cells.length) * 100);
      return { student, cells, pCount, aCount, lCount, pct };
    });
  }, [classStudents, attendanceRecords, activeClass.id]);

  const genderRollup = useMemo(() => {
    const maleCount = classStudents.filter((s) => s.gender === 'M').length;
    const femaleCount = classStudents.filter((s) => s.gender === 'F').length;
    const avgPct =
      registerRows.length > 0
        ? Math.round(registerRows.reduce((s, r) => s + r.pct, 0) / registerRows.length)
        : 0;
    return { maleCount, femaleCount, total: classStudents.length, avgPct };
  }, [classStudents, registerRows]);

  const handleExportRegisterCsv = () => {
    const rows = [
      [
        'Roll No',
        'Student Name',
        'Father Name',
        'B-Form',
        ...SAMPLED_DAYS.map((d) => `Nov-${d.label}`),
        'P',
        'A',
        'L',
        'Attendance %',
      ],
      ...registerRows.map((r) => [
        r.student.rollNo,
        r.student.name,
        r.student.fatherName,
        r.student.bForm,
        ...r.cells,
        String(r.pCount),
        String(r.aCount),
        String(r.lCount),
        `${r.pct}%`,
      ]),
    ];
    downloadCsv(`SED-ATT-03B_${activeClass.id}_Nov2026.csv`, rows);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <section className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('attendance', activeClass.id)}
            className="text-[12px] font-semibold text-primary hover:underline inline-flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span>Back to Daily Roll Call</span>
          </button>
          <h1 className="font-display text-[22px] font-bold text-on-surface tracking-tight mt-1">
            A4 Printable Monthly Attendance Register
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label="Class Section"
            value={activeClass.id}
            onChange={(e) => onSelectClassId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[13px] font-semibold min-h-[44px]"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.grade} {c.section} ({c.id})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportRegisterCsv}
            className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-on-surface text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">download</span>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[44px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">print</span>
            <span>Print A4 Register</span>
          </button>
        </div>
      </section>

      {/* Printable A4 Form SED-ATT-03B */}
      <article className="print-sheet bg-white rounded-2xl border border-outline-variant/60 shadow-sm p-5 sm:p-7 space-y-5 text-on-surface">
        {/* Statutory Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-primary pb-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-xl overflow-hidden border border-outline-variant/50 shrink-0 bg-surface-container-low">
              <SafeImage
                src={school.crestImageUrl}
                alt="School Crest"
                fallbackText="GHS"
                className="w-full h-full object-contain p-1"
              />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                School Education Department · Govt of Punjab
              </p>
              <h2 className="font-display text-[19px] font-bold text-on-surface">
                {school.name}
              </h2>
              <p className="text-[12px] text-on-surface-variant tabular-nums">
                EMIS: {school.emisCode} · Code: {school.schoolCode} · {school.academicYear}
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="font-mono text-[12px] font-bold text-primary">FORM SED-ATT-03B</p>
            <p className="text-[13px] font-semibold">Monthly Register: November 2026</p>
            <p className="text-[12px] text-on-surface-variant">
              {activeClass.grade} {activeClass.section} ({activeClass.subject})
            </p>
          </div>
        </header>

        {/* Gender-wise Rollup */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px] bg-surface-container-low/60 p-3.5 rounded-xl border border-outline-variant/40 tabular-nums">
          <div>
            <span className="text-on-surface-variant">Enrolled Boys</span>
            <p className="font-display text-[16px] font-bold text-on-surface">
              {genderRollup.maleCount}
            </p>
          </div>
          <div>
            <span className="text-on-surface-variant">Enrolled Girls</span>
            <p className="font-display text-[16px] font-bold text-on-surface">
              {genderRollup.femaleCount}
            </p>
          </div>
          <div>
            <span className="text-on-surface-variant">Total Strength</span>
            <p className="font-display text-[16px] font-bold text-on-surface">
              {genderRollup.total}
            </p>
          </div>
          <div>
            <span className="text-on-surface-variant">Monthly Avg Presence</span>
            <p className="font-display text-[16px] font-bold text-primary">
              {genderRollup.avgPct}%
            </p>
          </div>
        </div>

        {/* Register Grid */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px] tabular-nums">
            <thead>
              <tr className="bg-surface-container-low border-y border-outline-variant/60 text-on-surface-variant font-semibold">
                <th className="py-2.5 px-2.5 border-r border-outline-variant/30">Roll</th>
                <th className="py-2.5 px-3 border-r border-outline-variant/30">
                  Student &amp; Father Name
                </th>
                {SAMPLED_DAYS.map((d) => (
                  <th
                    key={d.label}
                    className="py-2.5 px-1.5 text-center border-r border-outline-variant/30 w-8 font-mono"
                  >
                    {d.label}
                  </th>
                ))}
                <th className="py-2.5 px-2 text-center text-primary">P</th>
                <th className="py-2.5 px-2 text-center text-error">A</th>
                <th className="py-2.5 px-2 text-center text-secondary">L</th>
                <th className="py-2.5 px-2.5 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/35">
              {registerRows.map(({ student, cells, pCount, aCount, lCount, pct }) => (
                <tr key={student.id}>
                  <td className="py-2 px-2.5 font-mono font-semibold text-primary border-r border-outline-variant/30">
                    #{student.rollNo}
                  </td>
                  <td className="py-2 px-3 border-r border-outline-variant/30">
                    <span className="font-semibold text-on-surface">{student.name}</span>
                    <span className="text-on-surface-variant text-[11px] block">
                      s/o {student.fatherName}
                    </span>
                  </td>
                  {cells.map((mark, idx) => (
                    <td
                      key={idx}
                      className={`py-2 px-1.5 text-center font-mono font-bold border-r border-outline-variant/30 ${
                        mark === 'A'
                          ? 'text-error bg-error-container/30'
                          : mark === 'L'
                            ? 'text-secondary bg-secondary-fixed/30'
                            : 'text-primary'
                      }`}
                    >
                      {mark}
                    </td>
                  ))}
                  <td className="py-2 px-2 text-center font-semibold text-primary">{pCount}</td>
                  <td className="py-2 px-2 text-center font-semibold text-error">{aCount}</td>
                  <td className="py-2 px-2 text-center font-semibold text-secondary">{lCount}</td>
                  <td className="py-2 px-2.5 text-right font-bold">{pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Statutory Signature Block */}
        <footer className="pt-6 grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-outline-variant/40 text-[12px]">
          <div>
            <p className="text-on-surface-variant">Compiled By (Class Teacher)</p>
            <p className="font-semibold text-on-surface mt-4 pt-1 border-t border-outline-variant">
              Muhammad Ali · EMP-8842 (BPS-16)
            </p>
          </div>
          <div>
            <p className="text-on-surface-variant">EMIS Clerk Verification</p>
            <p className="font-semibold text-on-surface mt-4 pt-1 border-t border-outline-variant">
              Synced · {school.emisCode} Ledger
            </p>
          </div>
          <div>
            <p className="text-on-surface-variant">Countersigned By</p>
            <p className="font-semibold text-on-surface mt-4 pt-1 border-t border-outline-variant">
              M. Tariq Mahmood · Senior Headmaster (BPS-18)
            </p>
          </div>
        </footer>
      </article>
    </div>
  );
}

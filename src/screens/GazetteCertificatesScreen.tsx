import { useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import {
  AcademicSessionState,
  CertificateRecord,
  ClassSection,
  ExamLedger,
  InventoryItem,
  LeaveRequest,
  SchoolContext,
  Student,
  TabId,
  UserRole,
} from '../types';
import { calculateGrade, downloadCsv } from '../utils/grading';

interface GazetteCertificatesScreenProps {
  school: SchoolContext;
  classes: ClassSection[];
  students: Student[];
  examLedgers: Record<string, ExamLedger>;
  certificates: CertificateRecord[];
  gazettePublished: boolean;
  role: UserRole;
  academicSession: AcademicSessionState;
  inventory: InventoryItem[];
  leaveRequests: LeaveRequest[];
  onPublishGazette: () => void;
  onIssueCertificate: (cert: Omit<CertificateRecord, 'id' | 'serialNo'>) => void;
  onUpdateAcademicSession: (next: AcademicSessionState) => void;
  onNavigate: (tab: TabId) => void;
  onShowToast: (msg: string) => void;
}

const AHMED_RAZA_SUBJECTS = [
  { subject: 'Mathematics', max: 100, obtained: 96 },
  { subject: 'General Science', max: 100, obtained: 91 },
  { subject: 'English', max: 100, obtained: 88 },
  { subject: 'Urdu', max: 100, obtained: 85 },
  { subject: 'Computer Science & Islamiyat', max: 100, obtained: 84 },
];

const CERT_TYPES: { id: CertificateRecord['type']; label: string; title: string }[] = [
  { id: 'SLC', label: 'SLC 17-C', title: 'School Leaving Certificate (Form 17-C)' },
  { id: 'Character', label: 'Character', title: 'Character & Conduct Certificate' },
  { id: 'Bonafide', label: 'Bonafide', title: 'Bonafide Student Certificate' },
  { id: 'Enrollment', label: 'Enrollment', title: 'Study & Enrollment Verification' },
];

export function GazetteCertificatesScreen({
  school,
  classes,
  students,
  examLedgers,
  certificates,
  gazettePublished,
  role,
  academicSession,
  inventory,
  leaveRequests,
  onPublishGazette,
  onIssueCertificate,
  onUpdateAcademicSession,
  onNavigate,
  onShowToast,
}: GazetteCertificatesScreenProps) {
  const [subTab, setSubTab] = useState<'gazette' | 'result-card' | 'certificates' | 'cycle'>(
    'gazette'
  );
  const [selectedClassId, setSelectedClassId] = useState<string>('8-A');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('8A-801');

  // Certificate generator form state
  const [certType, setCertType] = useState<CertificateRecord['type']>('SLC');
  const [certStudentId, setCertStudentId] = useState<string>('8A-801');
  const [certReason, setCertReason] = useState<string>(
    'Transfer of parent / Higher secondary progression'
  );
  const [certConduct, setCertConduct] = useState<string>('Exemplary');

  // Anti-counterfeit & compilation print controls
  const [showGuillocheBorder, setShowGuillocheBorder] = useState(true);
  const [showQrVerify, setShowQrVerify] = useState(true);
  const [showHmSeal, setShowHmSeal] = useState(true);
  const [batchPrintAll, setBatchPrintAll] = useState(false);

  const activeClass = classes.find((c) => c.id === selectedClassId) ?? classes[0];
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === activeClass.id),
    [students, activeClass.id]
  );

  // Build gazette ranking rows for the selected class
  const gazetteRows = useMemo(() => {
    const ledger = examLedgers[`mid-2026::${activeClass.id}`];
    const rows = classStudents.map((s) => {
      if (s.id === '8A-801') {
        return {
          student: s,
          totalObtained: 444,
          totalMax: 500,
          pct: 88.8,
          grade: 'A+',
          status: 'PASS',
        };
      }
      const entry = ledger?.marks[s.id];
      const subjectScore =
        entry?.obtained !== null && entry?.obtained !== undefined
          ? entry.obtained
          : Math.round((s.previousTermAvg / 100) * activeClass.maxMarks);
      const scale500 = Math.min(
        500,
        Math.round((subjectScore / activeClass.maxMarks) * 500)
      );
      const pct = Number(((scale500 / 500) * 100).toFixed(1));
      const g = calculateGrade(scale500, entry?.isAbsent ?? false, 500, 165);
      return {
        student: s,
        totalObtained: entry?.isAbsent ? 0 : scale500,
        totalMax: 500,
        pct: entry?.isAbsent ? 0 : pct,
        grade: entry?.isAbsent ? 'AB' : g.grade,
        status: entry?.isAbsent ? 'ABSENT' : g.passed ? 'PASS' : 'FAIL',
      };
    });
    return rows.sort((a, b) => b.totalObtained - a.totalObtained);
  }, [classStudents, examLedgers, activeClass]);

  const cardStudent =
    students.find((s) => s.id === selectedStudentId) ?? students[0];
  const certStudent =
    students.find((s) => s.id === certStudentId) ?? students[0];

  const cardSubjects = useMemo(() => {
    if (cardStudent.id === '8A-801') return AHMED_RAZA_SUBJECTS;
    const base = cardStudent.previousTermAvg;
    return [
      { subject: 'Mathematics', max: 100, obtained: Math.min(99, Math.max(35, base + 4)) },
      { subject: 'General Science', max: 100, obtained: Math.min(98, Math.max(35, base + 1)) },
      { subject: 'English', max: 100, obtained: Math.min(97, Math.max(35, base - 2)) },
      { subject: 'Urdu', max: 100, obtained: Math.min(96, Math.max(35, base - 1)) },
      {
        subject: 'Computer Science & Islamiyat',
        max: 100,
        obtained: Math.min(98, Math.max(35, base + 2)),
      },
    ];
  }, [cardStudent]);

  const cardTotals = useMemo(() => {
    const obtained = cardSubjects.reduce((s, x) => s + x.obtained, 0);
    const max = cardSubjects.reduce((s, x) => s + x.max, 0);
    const pct = Number(((obtained / max) * 100).toFixed(1));
    const g = calculateGrade(obtained, false, max, 165);
    return { obtained, max, pct, grade: g.grade };
  }, [cardSubjects]);

  const lowStockCount = useMemo(
    () => inventory.filter((i) => i.quantity < (i.safetyMin ?? 5)).length,
    [inventory]
  );
  const pendingLeavesCount = useMemo(
    () => leaveRequests.filter((l) => l.status === 'pending').length,
    [leaveRequests]
  );

  const handlePublishClick = () => {
    if (role === 'teacher') {
      onShowToast('RBAC Restriction: Only Headmaster (BPS-18) or Super Admin can sign and publish Gazette');
      return;
    }
    onPublishGazette();
  };

  const handleIssueCertSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (role === 'teacher') {
      onShowToast('RBAC Restriction: Official certificate issuance requires Headmaster (BPS-18) or Super Admin authority');
      return;
    }
    onIssueCertificate({
      type: certType,
      studentName: certStudent.name,
      fatherName: certStudent.fatherName,
      rollNo: certStudent.rollNo,
      classLabel: `Class ${certStudent.classId}`,
      bForm: certStudent.bForm,
      issueDate: '2026-11-26',
      reason: certReason.trim() || 'Official institutional issuance',
      conduct: certConduct,
      studentStatusAfter: certType === 'SLC' ? 'LEFT' : 'ACTIVE',
    });
  };

  const handleExportGazetteCsv = () => {
    downloadCsv(`Exam_Gazette_${activeClass.id}_AY2025-26.csv`, [
      ['Pos', 'Roll No', 'Student Name', 'Father Name', 'Obtained / 500', 'Percentage', 'Grade', 'Result'],
      ...gazetteRows.map((r, i) => [
        String(i + 1),
        r.student.rollNo,
        r.student.name,
        r.student.fatherName,
        String(r.totalObtained),
        `${r.pct}%`,
        r.grade,
        r.status,
      ]),
    ]);
  };

  const renderCertificateSheet = (templateType: CertificateRecord['type']) => {
    const meta = CERT_TYPES.find((c) => c.id === templateType) ?? CERT_TYPES[0];
    const relation = certStudent.gender === 'F' ? 'daughter of' : 'son of';
    const pronounPos = certStudent.gender === 'F' ? 'her' : 'his';
    return (
      <article
        key={templateType}
        className={`print-sheet bg-white rounded-2xl p-6 sm:p-8 space-y-6 ${
          showGuillocheBorder
            ? 'border-4 border-double border-primary/80'
            : 'border border-outline-variant/60'
        }`}
      >
        <header className="text-center border-b-2 border-primary/50 pb-5 space-y-2">
          <div className="w-16 h-16 mx-auto rounded-xl overflow-hidden border border-outline-variant/40">
            <SafeImage
              src={school.crestImageUrl}
              alt="Punjab School Crest"
              fallbackText="SED"
              className="w-full h-full object-contain p-1"
            />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
            School Education Department · Government of Punjab
          </p>
          <h2 className="font-display text-[22px] font-bold text-on-surface">
            {school.name}
          </h2>
          <p className="text-[12px] text-on-surface-variant tabular-nums">
            EMIS Code: {school.emisCode} · School Code: {school.schoolCode} · Board Code:{' '}
            {school.boardCode}
          </p>
          <div className="pt-2">
            <span className="inline-block px-4 py-1 border-y-2 border-primary font-display text-[15px] font-bold tracking-wide text-primary uppercase">
              {meta.title}
            </span>
          </div>
        </header>

        <div className="flex items-center justify-between text-[12px] font-mono tabular-nums">
          <span>
            Serial No: {templateType === 'SLC' ? 'SLC' : 'CRT'}-2026-LHR-PREVIEW
          </span>
          <span>Date: 26 Nov 2026</span>
        </div>

        <div className="text-[14px] leading-relaxed text-on-surface space-y-4">
          <p>
            This is to certify that{' '}
            <strong className="underline decoration-dotted">{certStudent.name}</strong> {relation}{' '}
            <strong className="underline decoration-dotted">{certStudent.fatherName}</strong>,
            bearing NADRA B-Form No.{' '}
            <span className="font-mono font-semibold">{certStudent.bForm}</span> and Date of Birth{' '}
            <span className="font-semibold">{certStudent.dob}</span>,{' '}
            {templateType === 'SLC'
              ? 'was a regular student of'
              : 'is currently a bonafide regular student of'}{' '}
            <span className="font-semibold">Class {certStudent.classId}</span> (Admission No.{' '}
            <span className="font-mono">{certStudent.admissionNo}</span>, Roll No.{' '}
            <span className="font-mono">#{certStudent.rollNo}</span>) during{' '}
            <span className="font-semibold">{academicSession.activeYear}</span>.
          </p>

          {templateType === 'Enrollment' ? (
            <p>
              As per the School Information System (SIS) attendance ledger, {pronounPos} cumulative
              term attendance stands at{' '}
              <span className="font-bold text-primary">
                {certStudent.historicalAttendancePct}%
              </span>{' '}
              and academic standing is verified in good order for scholarship, BISE registration,
              and institutional verification purposes.
            </p>
          ) : (
            <p>
              During {pronounPos} stay at this institution, {pronounPos} moral conduct and
              discipline have been assessed as{' '}
              <span className="font-bold text-primary">{certConduct}</span>. All school dues and
              library obligations stand fully cleared up to November 2026.
            </p>
          )}

          <p className="text-[13px] text-on-surface-variant">
            Purpose / Remarks: <span className="text-on-surface font-medium">{certReason}</span>
          </p>
        </div>

        <footer className="pt-8 flex items-end justify-between gap-6 border-t border-outline-variant/40 text-[12px]">
          <div className="flex items-center gap-3">
            {showQrVerify && (
              <div className="w-14 h-14 border border-outline-variant rounded-lg bg-surface-container-low flex items-center justify-center font-mono text-[10px] text-center p-1">
                QR EMIS
                <br />
                {school.emisCode}
              </div>
            )}
            <div className="text-[11px] text-on-surface-variant font-mono">
              <p>Verify: sis.punjab.gov.pk</p>
              <p>SIS Impact: {templateType === 'SLC' ? 'LEFT' : 'ACTIVE'}</p>
            </div>
          </div>

          <div className="text-right">
            {showHmSeal && (
              <p className="text-[10px] font-mono uppercase tracking-wider text-primary mb-2">
                [Official Seal · EMIS {school.emisCode}]
              </p>
            )}
            <p className="font-display font-bold text-on-surface">M. Tariq Mahmood</p>
            <p className="text-on-surface-variant">
              Senior Headmaster (BPS-18) · {school.name}
            </p>
          </div>
        </footer>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-Tabs */}
      <section className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-on-surface-variant">
            {school.name} · Board Code {school.boardCode} · {academicSession.activeYear}
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            Examination Gazette, Result Cards &amp; Certificates
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Examination and Certificate Views"
          className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40 overflow-x-auto no-scrollbar"
        >
          {[
            { id: 'gazette', label: 'Exam Gazette' },
            { id: 'result-card', label: 'A4 Result Card' },
            { id: 'certificates', label: 'Official Certificates (4)' },
            { id: 'cycle', label: 'Academic Cycle & Alerts' },
          ].map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id as typeof subTab)}
                className={`px-3.5 py-2 rounded-lg text-[12px] font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-primary-container text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: EXAM GAZETTE */}
      {subTab === 'gazette' && (
        <div className="space-y-4">
          <section className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/40">
            <div className="flex items-center gap-3 flex-wrap">
              <select
                aria-label="Gazette Class Section"
                value={activeClass.id}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] font-semibold min-h-[44px]"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.grade} {c.section} ({c.id})
                  </option>
                ))}
              </select>
              <div className="text-[12px]">
                <span className="font-semibold text-on-surface">
                  Status:{' '}
                  <span className={gazettePublished ? 'text-primary' : 'text-secondary'}>
                    {gazettePublished
                      ? 'Signed & Published by M. Tariq Mahmood (BPS-18)'
                      : 'Provisional · Awaiting Principal Lock'}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleExportGazetteCsv}
                className="px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[17px]">download</span>
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[17px]">print</span>
                <span>Print Gazette</span>
              </button>
              {!gazettePublished && (
                <button
                  type="button"
                  onClick={handlePublishClick}
                  className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[44px] inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[17px]">verified</span>
                  <span>Approve &amp; Publish</span>
                </button>
              )}
            </div>
          </section>

          <section className="print-sheet bg-white rounded-2xl border border-outline-variant/50 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between">
              <div>
                <h2 className="font-display text-[17px] font-bold text-on-surface">
                  Mid-Term Consolidated Gazette · {activeClass.grade} {activeClass.section}
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  {school.name} · EMIS {school.emisCode} · {academicSession.activeYear}
                </p>
              </div>
              <span className="font-mono text-[11px] font-bold text-primary">
                {gazettePublished ? 'SIGNED · BPS-18' : 'PROVISIONAL'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                <thead>
                  <tr className="bg-surface-container-low/70 border-b border-outline-variant/35 text-[11px] font-semibold text-on-surface-variant">
                    <th className="py-3 pl-5 pr-3">Pos</th>
                    <th className="py-3 px-3">Roll #</th>
                    <th className="py-3 px-3">Student &amp; Father</th>
                    <th className="py-3 px-3 text-right">Marks / 500</th>
                    <th className="py-3 px-3 text-right">%</th>
                    <th className="py-3 px-3 text-center">Grade</th>
                    <th className="py-3 px-3">Result</th>
                    <th className="no-print py-3 pl-3 pr-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25">
                  {gazetteRows.map((row, idx) => (
                    <tr key={row.student.id} className="hover:bg-surface-container-low/40">
                      <td className="py-3 pl-5 pr-3 font-display font-bold text-primary">
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] font-semibold">
                        #{row.student.rollNo}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-on-surface">{row.student.name}</p>
                        <p className="text-[11px] text-on-surface-variant">
                          s/o {row.student.fatherName}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-semibold">
                        {row.totalObtained} / 500
                      </td>
                      <td className="py-3 px-3 text-right font-bold">{row.pct}%</td>
                      <td className="py-3 px-3 text-center font-bold text-primary">
                        {row.grade}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`text-[12px] font-semibold ${
                            row.status === 'PASS' ? 'text-primary' : 'text-error'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="no-print py-3 pl-3 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(row.student.id);
                            setSubTab('result-card');
                          }}
                          className="text-[12px] font-semibold text-primary hover:underline"
                        >
                          View Card
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: PRINTABLE A4 RESULT CARD */}
      {subTab === 'result-card' && (
        <div className="space-y-4">
          <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/40">
            <label className="flex items-center gap-2.5">
              <span className="text-[12px] font-semibold text-on-surface-variant">Student:</span>
              <select
                value={cardStudent.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] font-semibold min-h-[44px]"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    Roll #{s.rollNo} · {s.name} ({s.classId})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[44px] inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[17px]">print</span>
              <span>Print A4 Result Card</span>
            </button>
          </div>

          <article className="print-sheet bg-white rounded-2xl border-2 border-primary/80 p-6 sm:p-8 space-y-6 max-w-4xl mx-auto">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-primary pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-xl overflow-hidden border border-outline-variant/40 shrink-0">
                  <SafeImage
                    src={school.crestImageUrl}
                    alt="School Crest"
                    fallbackText="GHS"
                    className="w-full h-full object-contain p-1"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    School Education Department · Punjab
                  </p>
                  <h2 className="font-display text-[20px] font-bold text-on-surface">
                    {school.name}
                  </h2>
                  <p className="text-[12px] text-on-surface-variant">
                    EMIS: {school.emisCode} · School Code: {school.schoolCode} ·{' '}
                    {academicSession.activeYear}
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-display text-[15px] font-bold text-primary">
                  OFFICIAL PROGRESS REPORT
                </p>
                <p className="text-[12px] text-on-surface-variant">Mid-Term Examination · Term II</p>
              </div>
            </header>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-low/60 p-4 rounded-xl border border-outline-variant/40">
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2 text-[12px] flex-1">
                <div>
                  <dt className="text-on-surface-variant">Student Name</dt>
                  <dd className="font-bold text-[14px] text-on-surface">{cardStudent.name}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Father&apos;s Name</dt>
                  <dd className="font-semibold text-on-surface">{cardStudent.fatherName}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Roll No / Class</dt>
                  <dd className="font-mono font-bold text-primary tabular-nums">
                    #{cardStudent.rollNo} · Class {cardStudent.classId}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Admission #</dt>
                  <dd className="font-mono font-medium">{cardStudent.admissionNo}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">NADRA B-Form</dt>
                  <dd className="font-mono font-medium tabular-nums">{cardStudent.bForm}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Term Attendance</dt>
                  <dd className="font-semibold tabular-nums">
                    {cardStudent.historicalAttendancePct}%
                  </dd>
                </div>
              </dl>
              <div className="w-20 h-24 rounded-xl overflow-hidden border border-outline-variant/60 shrink-0 bg-white">
                <SafeImage
                  src={cardStudent.photoUrl}
                  alt={cardStudent.name}
                  fallbackText={cardStudent.name}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] tabular-nums border border-outline-variant/50">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant/50 text-[12px] font-semibold text-on-surface-variant">
                    <th className="py-2.5 px-4">Subject</th>
                    <th className="py-2.5 px-4 text-right">Max Marks</th>
                    <th className="py-2.5 px-4 text-right">Obtained</th>
                    <th className="py-2.5 px-4 text-right">%</th>
                    <th className="py-2.5 px-4 text-center">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/35">
                  {cardSubjects.map((sub) => {
                    const g = calculateGrade(sub.obtained, false, sub.max, 33);
                    const subPct = Math.round((sub.obtained / sub.max) * 100);
                    return (
                      <tr key={sub.subject}>
                        <td className="py-2.5 px-4 font-semibold text-on-surface">{sub.subject}</td>
                        <td className="py-2.5 px-4 text-right">{sub.max}</td>
                        <td className="py-2.5 px-4 text-right font-bold">{sub.obtained}</td>
                        <td className="py-2.5 px-4 text-right">{subPct}%</td>
                        <td className="py-2.5 px-4 text-center font-bold text-primary">{g.grade}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-primary-fixed/30 font-bold border-t-2 border-primary">
                    <td className="py-3 px-4">GRAND TOTAL</td>
                    <td className="py-3 px-4 text-right">{cardTotals.max}</td>
                    <td className="py-3 px-4 text-right text-primary">{cardTotals.obtained}</td>
                    <td className="py-3 px-4 text-right text-primary">{cardTotals.pct}%</td>
                    <td className="py-3 px-4 text-center text-primary">
                      Grade {cardTotals.grade}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-surface-container-low/50 border border-outline-variant/40 text-[12px] tabular-nums">
              <div>
                <span className="text-on-surface-variant">Class Position</span>
                <p className="font-display text-[17px] font-bold text-primary">
                  {cardStudent.id === '8A-801' ? '1st in Class 8-A' : 'Merit List'}
                </p>
              </div>
              <div>
                <span className="text-on-surface-variant">Overall Standing</span>
                <p className="font-display text-[17px] font-bold text-on-surface">
                  {cardTotals.obtained} / {cardTotals.max} ({cardTotals.pct}%)
                </p>
              </div>
              <div>
                <span className="text-on-surface-variant">Remarks</span>
                <p className="font-semibold text-on-surface">
                  {cardTotals.pct >= 80
                    ? 'Outstanding academic distinction.'
                    : 'Satisfactory progress.'}
                </p>
              </div>
            </div>

            <footer className="pt-6 grid grid-cols-2 gap-8 border-t border-outline-variant/40 text-[12px]">
              <div>
                <p className="text-on-surface-variant">Class Incharge</p>
                <p className="font-semibold mt-5 pt-1 border-t border-outline-variant">
                  Muhammad Ali · SST Mathematics (BPS-16)
                </p>
              </div>
              <div className="text-right">
                <p className="text-on-surface-variant">Principal / Senior Headmaster</p>
                <p className="font-semibold mt-5 pt-1 border-t border-outline-variant">
                  M. Tariq Mahmood · BPS-18 ({school.name})
                </p>
              </div>
            </footer>
          </article>
        </div>
      )}

      {/* TAB 3: OFFICIAL CERTIFICATES (4 TEMPLATES + ANTI-COUNTERFEIT & BATCH COMPILATION) */}
      {subTab === 'certificates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Generator + Anti-Counterfeit + Register */}
          <div className="no-print lg:col-span-5 space-y-5">
            <form
              onSubmit={handleIssueCertSubmit}
              className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-4"
            >
              <div>
                <h2 className="font-display text-[17px] font-bold text-on-surface">
                  Generate Statutory Certificate (4 Templates)
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  Issuing Form 17-C (SLC) marks SIS status as LEFT.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
                {CERT_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCertType(t.id)}
                    className={`py-2 px-1.5 rounded-lg text-[11px] font-semibold min-h-[40px] ${
                      certType === t.id
                        ? 'bg-primary-container text-on-primary shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Student</span>
                <select
                  value={certStudentId}
                  onChange={(e) => setCertStudentId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      Roll #{s.rollNo} · {s.name} ({s.classId})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Purpose / Reason
                </span>
                <input
                  type="text"
                  value={certReason}
                  onChange={(e) => setCertReason(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>

              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Conduct &amp; Character
                </span>
                <select
                  value={certConduct}
                  onChange={(e) => setCertConduct(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  <option value="Exemplary">Exemplary</option>
                  <option value="Very Good">Very Good</option>
                  <option value="Good">Good</option>
                </select>
              </label>

              {/* Anti-Counterfeit & Compilation Controls */}
              <div className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/35 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  Anti-Counterfeit &amp; Print Compilation
                </p>
                <div className="flex flex-wrap gap-3 text-[12px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showGuillocheBorder}
                      onChange={(e) => setShowGuillocheBorder(e.target.checked)}
                    />
                    <span>Double Border</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showQrVerify}
                      onChange={(e) => setShowQrVerify(e.target.checked)}
                    />
                    <span>EMIS QR</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showHmSeal}
                      onChange={(e) => setShowHmSeal(e.target.checked)}
                    />
                    <span>HM Seal</span>
                  </label>
                </div>
                <div className="pt-1 flex items-center justify-between">
                  <span className="text-[12px] font-medium text-on-surface">
                    Batch Print All 4 Templates (A4)
                  </span>
                  <button
                    type="button"
                    onClick={() => setBatchPrintAll((v) => !v)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold ${
                      batchPrintAll
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface'
                    }`}
                  >
                    {batchPrintAll ? '4-Sheet Suite ON' : 'Single Sheet'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[17px]">print</span>
                  <span>{batchPrintAll ? 'Print All 4 (A4)' : 'Print Preview'}</span>
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold hover:bg-primary min-h-[44px]"
                >
                  Issue &amp; Sign ({certType})
                </button>
              </div>
            </form>

            {/* Issuance Register */}
            <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-outline-variant/35">
                <h3 className="font-display text-[15px] font-bold text-on-surface">
                  Certificate Issuance Register ({certificates.length})
                </h3>
              </div>
              <div className="divide-y divide-outline-variant/30">
                {certificates.map((c) => (
                  <div
                    key={c.id}
                    className="px-5 py-3 text-[12px] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-on-surface truncate">
                        {c.type} · {c.studentName} ({c.classLabel})
                      </p>
                      <p className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                        {c.serialNo} · {c.issueDate}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        c.studentStatusAfter === 'LEFT' ? 'text-secondary' : 'text-primary'
                      }`}
                    >
                      SIS: {c.studentStatusAfter}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Live A4 Certificate Preview (Single or All-4 Compilation Suite) */}
          <div className="lg:col-span-7 space-y-6">
            {batchPrintAll
              ? CERT_TYPES.map((t) => renderCertificateSheet(t.id))
              : renderCertificateSheet(certType)}
          </div>
        </div>
      )}

      {/* TAB 4: ACADEMIC CYCLE MANAGER & STATUTORY ALERTS */}
      {subTab === 'cycle' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Institutional Calendar Control
                </p>
                <h2 className="font-display text-[19px] font-bold text-on-surface mt-0.5">
                  Active Academic Session · {academicSession.activeYear}
                </h2>
                <p className="text-[12px] text-on-surface-variant mt-0.5">
                  Controls promotion ledgers, term assessments, and EMIS register headers.
                </p>
              </div>
              <span
                className={`text-[12px] font-bold px-3 py-1 rounded-lg ${
                  academicSession.status === 'Open'
                    ? 'bg-primary-fixed/40 text-primary'
                    : 'bg-error-container/50 text-error'
                }`}
              >
                Session {academicSession.status}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-surface-container-low/70 border border-outline-variant/35 space-y-2 tabular-nums">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold text-on-surface">Instructional Term Progress</span>
                <span className="font-bold text-primary">
                  {academicSession.elapsedDays} / {academicSession.totalDays} Days (
                  {Math.round((academicSession.elapsedDays / academicSession.totalDays) * 100)}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((academicSession.elapsedDays / academicSession.totalDays) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(['AY 2025–26', 'AY 2026–27'] as const).map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    if (role === 'teacher') {
                      onShowToast(
                        'RBAC Restriction: Changing active academic cycle requires Headmaster (BPS-18) or Super Admin authority'
                      );
                      return;
                    }
                    onUpdateAcademicSession({ ...academicSession, activeYear: yr });
                  }}
                  className={`px-4 py-2 rounded-xl text-[12px] font-semibold min-h-[44px] border ${
                    academicSession.activeYear === yr
                      ? 'bg-primary-container text-on-primary border-primary-container'
                      : 'bg-surface-container-low text-on-surface border-outline-variant/40'
                  }`}
                >
                  {yr}
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  if (role === 'teacher') {
                    onShowToast(
                      'RBAC Restriction: Locking academic cycle requires Headmaster (BPS-18) or Super Admin authority'
                    );
                    return;
                  }
                  onUpdateAcademicSession({
                    ...academicSession,
                    status: academicSession.status === 'Open' ? 'Locked' : 'Open',
                  });
                }}
                className="px-4 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-on-surface text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">
                  {academicSession.status === 'Open' ? 'lock' : 'lock_open'}
                </span>
                <span>
                  {academicSession.status === 'Open' ? 'Lock Current Cycle' : 'Reopen Cycle'}
                </span>
              </button>
            </div>
          </section>

          <section className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-outline-variant/35">
              <h3 className="font-display text-[16px] font-bold text-on-surface">
                Gazette Circulars &amp; Statutory Alerts
              </h3>
            </div>
            <div className="divide-y divide-outline-variant/30">
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="w-full text-left px-5 py-3.5 hover:bg-surface-container-low/50 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-[13px] font-semibold text-on-surface">
                    NSB Stock Reorder Alert ({lowStockCount} SKUs Critical/Low)
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    Review Form S-3 replenishment indent before district audit.
                  </p>
                </div>
                <span className="material-symbols-outlined text-[18px] text-primary">
                  chevron_right
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('leave-audit')}
                className="w-full text-left px-5 py-3.5 hover:bg-surface-container-low/50 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-[13px] font-semibold text-on-surface">
                    Faculty Leave E-File Queue ({pendingLeavesCount} Pending)
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    Headmaster BPS-18 approval required for substitute duty lock.
                  </p>
                </div>
                <span className="material-symbols-outlined text-[18px] text-primary">
                  chevron_right
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('marks')}
                className="w-full text-left px-5 py-3.5 hover:bg-surface-container-low/50 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-[13px] font-semibold text-on-surface">
                    Circular #SED-418 · EMIS Mid-Term Freeze (Nov 28)
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    Verify Class 8-A &amp; 9-A pending marks ledgers.
                  </p>
                </div>
                <span className="material-symbols-outlined text-[18px] text-primary">
                  chevron_right
                </span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

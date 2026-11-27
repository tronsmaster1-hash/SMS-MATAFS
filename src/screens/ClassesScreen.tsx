import { useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import { SCHOOL_CONTEXT, TODAY_DATE } from '../data/seedData';
import {
  AttendanceDayRecord,
  ClassSection,
  ExamLedger,
  Student,
  TabId,
} from '../types';
import { calculateGrade, summarizeAttendance, summarizeExamLedger } from '../utils/grading';

interface ClassesScreenProps {
  classes: ClassSection[];
  students: Student[];
  selectedClassId: string;
  onSelectClassId: (id: string) => void;
  attendanceRecords: Record<string, AttendanceDayRecord>;
  examLedgers: Record<string, ExamLedger>;
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onNavigate: (tab: TabId, classId?: string) => void;
  onOpenAdmissionForm?: () => void;
}

export function ClassesScreen({
  classes,
  students,
  selectedClassId,
  onSelectClassId,
  attendanceRecords,
  examLedgers,
  onAddStudent,
  onNavigate,
  onOpenAdmissionForm,
}: ClassesScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [dossierTab, setDossierTab] = useState<'personal' | 'academic' | 'documents' | 'admission-a4'>('personal');
  const [newAdmOpen, setNewAdmOpen] = useState(false);

  // New admission form state
  const [admName, setAdmName] = useState('');
  const [admFather, setAdmFather] = useState('');
  const [admBForm, setAdmBForm] = useState('');
  const [admPhone, setAdmPhone] = useState('');
  const [admPrevSchool, setAdmPrevSchool] = useState('');

  const activeClass = classes.find((c) => c.id === selectedClassId) ?? classes[0];

  const classRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => s.classId === activeClass.id)
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q) ||
          s.rollNo.includes(q) ||
          s.bForm.includes(q)
        );
      });
  }, [students, activeClass.id, searchQuery]);

  const activeLedger = examLedgers[`mid-2026::${activeClass.id}`];
  const activeTodayAtt = attendanceRecords[`${TODAY_DATE}::${activeClass.id}`];

  const handleOpenStudent = (student: Student) => {
    setSelectedStudent(student);
    setDossierTab('personal');
  };

  const handleCreateAdmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!admName.trim() || !admFather.trim()) return;
    const nextRoll = String(810 + students.filter((s) => s.classId === activeClass.id).length + 1);
    onAddStudent({
      rollNo: nextRoll,
      admissionNo: `GHS-2026-${Math.floor(200 + Math.random() * 700)}`,
      name: admName.trim(),
      fatherName: admFather.trim(),
      fatherCnic: '35202-4829100-1',
      fatherOccupation: 'Self Employed',
      bForm: admBForm.trim() || '35202-9012834-1',
      dob: '12 May 2012',
      gender: 'M',
      bloodGroup: 'O+',
      address: 'Lahore City Tehsil',
      previousSchool: admPrevSchool.trim() || 'Govt Primary School Lahore',
      classId: activeClass.id,
      guardianPhone: admPhone.trim() || '0300-4455123',
      historicalAttendancePct: 100,
      previousTermAvg: 75,
      photoCompliant: false,
    });
    setNewAdmOpen(false);
    setAdmName('');
    setAdmFather('');
    setAdmBForm('');
    setAdmPhone('');
    setAdmPrevSchool('');
  };

  return (
    <div className="space-y-5">
      {/* Page Title, New Admission & Search */}
      <section className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight">
            Assigned Classes &amp; Student 360° Dossiers
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            Inspect student enrollment, academic trail, documents, or print statutory A4 Admission Forms
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 sm:w-64">
            <span className="material-symbols-outlined text-[19px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, roll no, B-Form..."
              aria-label="Search students"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[13px] text-on-surface placeholder:text-outline focus:outline-2 focus:outline-primary min-h-[44px]"
            />
          </div>
          {onOpenAdmissionForm && (
            <button
              type="button"
              onClick={onOpenAdmissionForm}
              className="px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/60 text-on-surface text-[12px] font-semibold hover:bg-surface-container min-h-[44px] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">assignment_ind</span>
              <span>A4 Admission Form</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setNewAdmOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[44px] whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">person_add</span>
            <span>New Admission</span>
          </button>
        </div>
      </section>

      {/* Class Selector Grid */}
      <section aria-label="Assigned Sections" className="no-print grid grid-cols-2 lg:grid-cols-5 gap-3">
        {classes.map((cls) => {
          const isSelected = cls.id === activeClass.id;
          const clsStudents = students.filter((s) => s.classId === cls.id);
          const attSummary = summarizeAttendance(
            clsStudents,
            attendanceRecords[`${TODAY_DATE}::${cls.id}`]
          );
          const examSummary = summarizeExamLedger(
            clsStudents,
            examLedgers[`mid-2026::${cls.id}`],
            cls.maxMarks,
            cls.passMarks
          );

          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => onSelectClassId(cls.id)}
              className={`text-left p-4 rounded-2xl border transition-all min-h-[104px] flex flex-col justify-between ${
                isSelected
                  ? 'bg-primary-container text-on-primary border-primary-container shadow-[0_4px_12px_rgba(6,95,70,0.2)]'
                  : 'bg-surface-container-lowest text-on-surface border-outline-variant/40 hover:bg-surface-container-low'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected ? 'text-primary-fixed' : 'text-primary'
                    }`}
                  >
                    P{cls.periodNumber} · {cls.id}
                  </span>
                  <h2 className="font-display text-[15px] font-bold mt-0.5 leading-snug">
                    {cls.subject}
                  </h2>
                </div>
                <span
                  className={`text-[12px] font-semibold tabular-nums ${
                    isSelected ? 'text-primary-fixed' : 'text-on-surface-variant'
                  }`}
                >
                  {clsStudents.length} std
                </span>
              </div>

              <div
                className={`text-[11px] mt-3 tabular-nums flex items-center justify-between gap-2 ${
                  isSelected ? 'text-on-primary/85' : 'text-on-surface-variant'
                }`}
              >
                <span>Today: {attSummary.ratePct}%</span>
                <span>Avg: {examSummary.averagePct}%</span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Active Class Header + Roster Table */}
      <section className="no-print bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-outline-variant/35 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-[18px] font-bold text-on-surface">
              {activeClass.grade} {activeClass.section} — {activeClass.subject}
            </h2>
            <p className="text-[12px] text-on-surface-variant mt-0.5 tabular-nums">
              {activeClass.room} · {activeClass.scheduleTime} · {classRoster.length} shown
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => onNavigate('attendance', activeClass.id)}
              className="px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold hover:bg-surface-container transition-colors min-h-[40px] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">event_available</span>
              <span>Take Roll Call</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('marks', activeClass.id)}
              className="px-3.5 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary transition-colors min-h-[40px] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">edit_square</span>
              <span>Edit Marks</span>
            </button>
          </div>
        </div>

        {classRoster.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <span className="material-symbols-outlined text-[32px] text-outline">person_search</span>
            <p className="text-[14px] font-semibold text-on-surface mt-2">No matching students</p>
            <p className="text-[12px] text-on-surface-variant mt-1">
              Clear or adjust your search query to view the full section roster.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low/70 border-b border-outline-variant/35 text-[11px] font-semibold text-on-surface-variant">
                    <th className="py-3 pl-5 pr-3 w-20">Roll</th>
                    <th className="py-3 px-3">Student &amp; Guardian</th>
                    <th className="py-3 px-3">B-Form / Admission</th>
                    <th className="py-3 px-3">Today</th>
                    <th className="py-3 px-3 text-right">Term Att.</th>
                    <th className="py-3 px-3 text-right">Mid-Term</th>
                    <th className="py-3 pl-3 pr-5 text-right">360° Dossier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25 text-[13px]">
                  {classRoster.map((student) => {
                    const todayStatus = activeTodayAtt?.statuses[student.id] ?? 'present';
                    const markEntry = activeLedger?.marks[student.id];
                    const gradeInfo = calculateGrade(
                      markEntry?.obtained ?? null,
                      markEntry?.isAbsent ?? false,
                      activeClass.maxMarks,
                      activeClass.passMarks
                    );

                    return (
                      <tr
                        key={student.id}
                        onClick={() => handleOpenStudent(student)}
                        className="hover:bg-surface-container-low/50 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 font-mono text-[12px] font-semibold text-primary tabular-nums">
                          #{student.rollNo}
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="font-semibold text-on-surface">{student.name}</p>
                          <p className="text-[12px] text-on-surface-variant">
                            s/o {student.fatherName}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[12px] text-on-surface-variant tabular-nums">
                          <p>{student.bForm}</p>
                          <p className="text-[11px]">{student.admissionNo}</p>
                        </td>
                        <td className="py-3.5 px-3">
                          <StatusText status={todayStatus} />
                        </td>
                        <td className="py-3.5 px-3 text-right font-medium tabular-nums">
                          {student.historicalAttendancePct}%
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums">
                          {markEntry?.isAbsent ? (
                            <span className="text-error font-semibold">AB</span>
                          ) : markEntry?.obtained !== null && markEntry?.obtained !== undefined ? (
                            <span className="font-semibold text-on-surface">
                              {markEntry.obtained}/{activeClass.maxMarks}{' '}
                              <span className="text-on-surface-variant font-normal">
                                ({gradeInfo.grade})
                              </span>
                            </span>
                          ) : (
                            <span className="text-outline">Pending</span>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right">
                          <span className="material-symbols-outlined text-[18px] text-on-surface-variant align-middle">
                            chevron_right
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="md:hidden divide-y divide-outline-variant/30">
              {classRoster.map((student) => {
                const todayStatus = activeTodayAtt?.statuses[student.id] ?? 'present';
                const markEntry = activeLedger?.marks[student.id];

                return (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => handleOpenStudent(student)}
                    className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-container-low/60 transition-colors min-h-[64px]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-surface-container text-primary font-mono text-[12px] font-semibold flex items-center justify-center shrink-0 tabular-nums">
                        {student.rollNo}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-on-surface truncate">
                          {student.name}
                        </p>
                        <p className="text-[12px] text-on-surface-variant truncate tabular-nums">
                          s/o {student.fatherName} · Att {student.historicalAttendancePct}%
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right tabular-nums">
                        <StatusText status={todayStatus} />
                        <p className="text-[11px] text-on-surface-variant mt-0.5">
                          {markEntry?.isAbsent
                            ? 'Exam: AB'
                            : markEntry?.obtained !== null && markEntry?.obtained !== undefined
                              ? `${markEntry.obtained}/${activeClass.maxMarks}`
                              : 'Marks pending'}
                        </p>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                        chevron_right
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Student 360° Digital Dossier & Printable A4 Admission Form Modal */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Student 360 Dossier for ${selectedStudent.name}`}
          onClick={() => setSelectedStudent(null)}
        >
          <div
            className="print-sheet w-full sm:max-w-2xl bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl shadow-xl border border-outline-variant/40 overflow-hidden max-h-[90dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print sm:hidden w-10 h-1.5 bg-outline-variant rounded-full mx-auto mt-3" />

            <div className="no-print px-5 py-4 border-b border-outline-variant/35 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl overflow-hidden border border-outline-variant/50 shrink-0">
                  <SafeImage
                    src={selectedStudent.photoUrl}
                    alt={selectedStudent.name}
                    fallbackText={selectedStudent.name}
                  />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-primary tabular-nums">
                    Roll #{selectedStudent.rollNo} · {selectedStudent.admissionNo} · {activeClass.grade} {activeClass.section}
                  </p>
                  <h3 className="font-display text-[19px] font-bold text-on-surface mt-0.5">
                    {selectedStudent.name}
                  </h3>
                  <p className="text-[12px] text-on-surface-variant">
                    s/o {selectedStudent.fatherName} · B-Form {selectedStudent.bForm}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                aria-label="Close student dossier"
                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* 360° Dossier Tabs */}
            <div className="no-print px-5 pt-3 border-b border-outline-variant/30 flex items-center gap-1 overflow-x-auto no-scrollbar">
              {[
                { id: 'personal', label: 'Personal & Parent' },
                { id: 'academic', label: 'Academic Trail' },
                { id: 'documents', label: 'Documents (4)' },
                { id: 'admission-a4', label: 'A4 Admission Form' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDossierTab(t.id as typeof dossierTab)}
                  className={`px-3 py-2 text-[12px] font-semibold border-b-2 whitespace-nowrap transition-colors ${
                    dossierTab === t.id
                      ? 'border-primary text-primary'
                      : 'border-transparent text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {dossierTab === 'personal' && (
                <>
                  <div className="grid grid-cols-3 gap-3 tabular-nums">
                    <div className="p-3 rounded-xl bg-surface-container-low">
                      <p className="text-[11px] text-on-surface-variant">Term Attendance</p>
                      <p className="font-display text-[19px] font-bold text-primary">
                        {selectedStudent.historicalAttendancePct}%
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-surface-container-low">
                      <p className="text-[11px] text-on-surface-variant">Prev Term Avg</p>
                      <p className="font-display text-[19px] font-bold text-on-surface">
                        {selectedStudent.previousTermAvg}%
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-surface-container-low">
                      <p className="text-[11px] text-on-surface-variant">Blood Group</p>
                      <p className="font-display text-[19px] font-bold text-error">
                        {selectedStudent.bloodGroup}
                      </p>
                    </div>
                  </div>

                  <dl className="divide-y divide-outline-variant/30 text-[13px] border border-outline-variant/35 rounded-xl">
                    <div className="px-4 py-2.5 flex justify-between gap-3">
                      <dt className="text-on-surface-variant">Date of Birth</dt>
                      <dd className="font-medium tabular-nums">{selectedStudent.dob}</dd>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between gap-3">
                      <dt className="text-on-surface-variant">Father CNIC &amp; Occupation</dt>
                      <dd className="font-mono text-[12px] text-right">
                        {selectedStudent.fatherCnic} · {selectedStudent.fatherOccupation}
                      </dd>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between gap-3">
                      <dt className="text-on-surface-variant">Guardian Contact</dt>
                      <dd className="font-mono font-medium tabular-nums">
                        {selectedStudent.guardianPhone}
                      </dd>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between gap-3">
                      <dt className="text-on-surface-variant">Residential Address</dt>
                      <dd className="text-right max-w-[60%]">{selectedStudent.address}</dd>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between gap-3">
                      <dt className="text-on-surface-variant">Previous School</dt>
                      <dd className="text-right">{selectedStudent.previousSchool}</dd>
                    </div>
                  </dl>
                </>
              )}

              {dossierTab === 'academic' && (
                <div className="space-y-3 text-[13px]">
                  <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-on-surface">
                        Mid-Term ({activeClass.subject}) · AY 2025–26
                      </p>
                      <p className="text-[12px] text-on-surface-variant">
                        Active Class Ledger Standing
                      </p>
                    </div>
                    <span className="font-display text-[17px] font-bold text-primary tabular-nums">
                      {(() => {
                        const entry = activeLedger?.marks[selectedStudent.id];
                        if (entry?.isAbsent) return 'AB';
                        if (entry?.obtained !== null && entry?.obtained !== undefined) {
                          return `${entry.obtained} / ${activeClass.maxMarks}`;
                        }
                        return `${selectedStudent.previousTermAvg}% (Prev)`;
                      })()}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl border border-outline-variant/40 space-y-2">
                    <p className="font-semibold text-on-surface">Cumulative Academic History</p>
                    <p className="text-[12px] text-on-surface-variant">
                      • Class 7 Annual Examination: Promoted with {selectedStudent.previousTermAvg}% aggregate
                    </p>
                    <p className="text-[12px] text-on-surface-variant">
                      • Co-Curricular: House Prefect &amp; Inter-School Mathematics Quiz Participant
                    </p>
                  </div>
                </div>
              )}

              {dossierTab === 'documents' && (
                <div className="divide-y divide-outline-variant/30 border border-outline-variant/35 rounded-xl text-[13px]">
                  {[
                    { name: 'NADRA Child Registration Certificate (B-Form)', ref: selectedStudent.bForm, status: 'Verified' },
                    { name: 'Father / Guardian CNIC Copy', ref: selectedStudent.fatherCnic, status: 'Verified' },
                    { name: 'Previous School Leaving Certificate (SLC)', ref: selectedStudent.previousSchool, status: 'On File' },
                    { name: 'Biometric White-BG Portrait (CR-80)', ref: selectedStudent.admissionNo, status: selectedStudent.photoCompliant ? 'Compliant' : 'Pending Upload' },
                  ].map((doc) => (
                    <div key={doc.name} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-on-surface">{doc.name}</p>
                        <p className="text-[11px] font-mono text-on-surface-variant">{doc.ref}</p>
                      </div>
                      <span
                        className={`text-[11px] font-bold ${
                          doc.status === 'Pending Upload' ? 'text-secondary' : 'text-primary'
                        }`}
                      >
                        {doc.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {dossierTab === 'admission-a4' && (
                <div className="space-y-4">
                  <div className="no-print flex justify-end">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold inline-flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[16px]">print</span>
                      <span>Print A4 Admission Form</span>
                    </button>
                  </div>

                  <div className="border-2 border-primary/80 rounded-xl p-5 space-y-4 bg-white text-[12px]">
                    <div className="flex items-center justify-between border-b border-outline-variant/50 pb-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-primary">
                          School Education Department · Punjab
                        </p>
                        <h4 className="font-display text-[16px] font-bold">
                          {SCHOOL_CONTEXT.name} — Admission &amp; Withdrawal Register
                        </h4>
                        <p className="text-[11px] text-on-surface-variant">
                          EMIS {SCHOOL_CONTEXT.emisCode} · Vol IX Folio #084 · {SCHOOL_CONTEXT.academicYear}
                        </p>
                      </div>
                      <div className="w-12 h-14 border border-outline-variant rounded overflow-hidden">
                        <SafeImage
                          src={selectedStudent.photoUrl}
                          alt={selectedStudent.name}
                          fallbackText={selectedStudent.name}
                        />
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 tabular-nums">
                      <div>
                        <dt className="text-on-surface-variant">1. Admission No</dt>
                        <dd className="font-mono font-bold text-primary">{selectedStudent.admissionNo}</dd>
                      </div>
                      <div>
                        <dt className="text-on-surface-variant">2. Class &amp; Roll No</dt>
                        <dd className="font-semibold">Class {selectedStudent.classId} · #{selectedStudent.rollNo}</dd>
                      </div>
                      <div>
                        <dt className="text-on-surface-variant">3. Candidate Name</dt>
                        <dd className="font-bold">{selectedStudent.name}</dd>
                      </div>
                      <div>
                        <dt className="text-on-surface-variant">4. Father&apos;s Name</dt>
                        <dd className="font-semibold">{selectedStudent.fatherName}</dd>
                      </div>
                      <div>
                        <dt className="text-on-surface-variant">5. NADRA B-Form</dt>
                        <dd className="font-mono">{selectedStudent.bForm}</dd>
                      </div>
                      <div>
                        <dt className="text-on-surface-variant">6. Date of Birth</dt>
                        <dd>{selectedStudent.dob}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-on-surface-variant">7. Previous Institution &amp; Address</dt>
                        <dd>{selectedStudent.previousSchool} — {selectedStudent.address}</dd>
                      </div>
                    </dl>

                    <div className="pt-4 border-t border-outline-variant/40 flex justify-between text-[11px]">
                      <span>Guardian Signature: _______________</span>
                      <span className="font-semibold">M. Tariq Mahmood · Headmaster (BPS-18)</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="no-print flex items-center gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudent(null);
                    onNavigate('attendance', activeClass.id);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold hover:bg-surface-container min-h-[44px]"
                >
                  Open Attendance
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudent(null);
                    onNavigate('id-cards');
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-surface-container-low text-primary text-[12px] font-semibold hover:bg-surface-container min-h-[44px]"
                >
                  CR-80 ID Card
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudent(null);
                    onNavigate('marks', activeClass.id);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[44px]"
                >
                  Update Marks
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Admission Modal */}
      {newAdmOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setNewAdmOpen(false)}
        >
          <form
            onSubmit={handleCreateAdmission}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-4"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              Enroll New Student into Class {activeClass.id}
            </h3>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Student Name</span>
              <input
                type="text"
                required
                value={admName}
                onChange={(e) => setAdmName(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Father&apos;s Name</span>
              <input
                type="text"
                required
                value={admFather}
                onChange={(e) => setAdmFather(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">B-Form</span>
                <input
                  type="text"
                  value={admBForm}
                  onChange={(e) => setAdmBForm(e.target.value)}
                  placeholder="35202-xxxxxxx-1"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Phone</span>
                <input
                  type="text"
                  value={admPhone}
                  onChange={(e) => setAdmPhone(e.target.value)}
                  placeholder="0300-xxxxxxx"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Previous School</span>
              <input
                type="text"
                value={admPrevSchool}
                onChange={(e) => setAdmPrevSchool(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewAdmOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Admit Student
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function StatusText({ status }: { status: 'present' | 'absent' | 'late' }) {
  if (status === 'present') {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary">
        <span className="material-symbols-outlined text-[15px]">check_circle</span>
        <span>Present</span>
      </span>
    );
  }
  if (status === 'late') {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-secondary">
        <span className="material-symbols-outlined text-[15px]">schedule</span>
        <span>Late</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-error">
      <span className="material-symbols-outlined text-[15px]">cancel</span>
      <span>Absent</span>
    </span>
  );
}

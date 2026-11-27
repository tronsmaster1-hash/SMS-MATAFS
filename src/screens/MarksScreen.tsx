import { useMemo, useState } from 'react';
import { ClassSection, ExamCycle, ExamLedger, Student } from '../types';
import { calculateGrade, downloadCsv, summarizeExamLedger } from '../utils/grading';

type MarksFilter = 'all' | 'entered' | 'pending' | 'below_pass';

interface MarksScreenProps {
  classes: ClassSection[];
  students: Student[];
  examCycles: ExamCycle[];
  selectedClassId: string;
  onSelectClassId: (id: string) => void;
  examLedgers: Record<string, ExamLedger>;
  onUpdateMark: (
    examId: string,
    classId: string,
    studentId: string,
    obtained: number | null,
    isAbsent: boolean
  ) => void;
  onSaveDraft: (examId: string, classId: string) => void;
  onSubmitLedger: (examId: string, classId: string) => void;
  onReopenLedger: (examId: string, classId: string) => void;
}

export function MarksScreen({
  classes,
  students,
  examCycles,
  selectedClassId,
  onSelectClassId,
  examLedgers,
  onUpdateMark,
  onSaveDraft,
  onSubmitLedger,
  onReopenLedger,
}: MarksScreenProps) {
  const [selectedExamId, setSelectedExamId] = useState(examCycles[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<MarksFilter>('all');
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const activeExam = examCycles.find((e) => e.id === selectedExamId) ?? examCycles[0];
  const activeClass = classes.find((c) => c.id === selectedClassId) ?? classes[0];
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === activeClass.id),
    [students, activeClass.id]
  );

  const ledgerKey = `${activeExam.id}::${activeClass.id}`;
  const currentLedger = examLedgers[ledgerKey];
  const isLocked = currentLedger?.submittedAt !== null && currentLedger?.submittedAt !== undefined;

  const summary = summarizeExamLedger(
    classStudents,
    currentLedger,
    activeClass.maxMarks,
    activeClass.passMarks
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classStudents.filter((student) => {
      if (q) {
        const matches =
          student.name.toLowerCase().includes(q) ||
          student.fatherName.toLowerCase().includes(q) ||
          student.rollNo.includes(q);
        if (!matches) return false;
      }

      const entry = currentLedger?.marks[student.id];
      const hasScore =
        entry?.isAbsent || (entry?.obtained !== null && entry?.obtained !== undefined);

      if (filter === 'entered') return hasScore;
      if (filter === 'pending') return !hasScore;
      if (filter === 'below_pass') {
        if (entry?.isAbsent) return true;
        return (
          entry?.obtained !== null &&
          entry?.obtained !== undefined &&
          entry.obtained < activeClass.passMarks
        );
      }
      return true;
    });
  }, [classStudents, searchQuery, filter, currentLedger, activeClass.passMarks]);

  const handleExportCsv = () => {
    const rows: string[][] = [
      [
        'Roll No',
        'Student Name',
        'Father Name',
        'Exam',
        'Class',
        'Subject',
        'Obtained Marks',
        'Max Marks',
        'Grade',
        'Result',
      ],
      ...classStudents.map((s) => {
        const entry = currentLedger?.marks[s.id];
        const info = calculateGrade(
          entry?.obtained ?? null,
          entry?.isAbsent ?? false,
          activeClass.maxMarks,
          activeClass.passMarks
        );
        return [
          s.rollNo,
          s.name,
          s.fatherName,
          activeExam.title,
          `${activeClass.grade} ${activeClass.section}`,
          activeClass.subject,
          entry?.isAbsent ? 'AB' : entry?.obtained !== null && entry?.obtained !== undefined ? String(entry.obtained) : '',
          String(activeClass.maxMarks),
          info.grade,
          entry?.isAbsent ? 'ABSENT' : info.grade === '—' ? 'PENDING' : info.passed ? 'PASS' : 'FAIL',
        ];
      }),
    ];
    downloadCsv(`marks_${activeExam.id}_${activeClass.id}.csv`, rows);
  };

  return (
    <div className="space-y-5">
      {/* Screen Header & Exam Selector */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight">
            Examination Marks Ledger
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            {activeExam.title} · {activeExam.term} · {activeExam.deadlineLabel}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            aria-label="Select Examination Cycle"
            value={activeExam.id}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[13px] font-semibold text-on-surface min-h-[44px] focus:outline-2 focus:outline-primary"
          >
            {examCycles.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title} ({ex.term})
              </option>
            ))}
          </select>

          <div
            className="flex items-center gap-1 p-1 bg-surface-container-low rounded-xl border border-outline-variant/40 overflow-x-auto no-scrollbar"
            role="tablist"
            aria-label="Section Marks Tabs"
          >
            {classes.map((cls) => {
              const isSelected = cls.id === activeClass.id;
              const ledger = examLedgers[`${activeExam.id}::${cls.id}`];
              const submitted = Boolean(ledger?.submittedAt);
              return (
                <button
                  key={cls.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectClassId(cls.id)}
                  className={`px-3 py-2 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 min-h-[38px] transition-colors inline-flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-primary-container text-on-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span>{cls.id}</span>
                  {submitted && (
                    <span
                      className={`material-symbols-outlined text-[14px] ${
                        isSelected ? 'text-primary-fixed' : 'text-primary'
                      }`}
                    >
                      lock
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Class Analytics Strip */}
      <section className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-outline-variant/30">
          <div>
            <h2 className="font-display text-[17px] font-bold text-on-surface">
              {activeClass.grade} {activeClass.section} · {activeClass.subject}
            </h2>
            <p className="text-[12px] text-on-surface-variant tabular-nums">
              Maximum Marks: {activeClass.maxMarks} · Passing Threshold: {activeClass.passMarks}
            </p>
          </div>
          {isLocked ? (
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary">
              <span className="material-symbols-outlined text-[16px]">verified</span>
              <span>Submitted to EMIS · {currentLedger?.submittedAt}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-secondary">
              <span className="material-symbols-outlined text-[16px]">edit_note</span>
              <span>Editable Draft · {summary.pendingCount} pending</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 tabular-nums">
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">Class Average</p>
            <p className="font-display text-[20px] font-bold text-on-surface mt-0.5">
              {summary.averageMarks}{' '}
              <span className="text-[12px] font-medium text-on-surface-variant">
                / {activeClass.maxMarks} ({summary.averagePct}%)
              </span>
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">Highest Score</p>
            <p className="font-display text-[20px] font-bold text-primary mt-0.5">
              {summary.highest}
              <span className="text-[12px] font-medium text-on-surface-variant">
                {' '}
                / {activeClass.maxMarks}
              </span>
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">Pass Rate</p>
            <p className="font-display text-[20px] font-bold text-on-surface mt-0.5">
              {summary.passRatePct}%
              <span className="text-[12px] font-medium text-on-surface-variant">
                {' '}
                ({summary.passCount} passed)
              </span>
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-on-surface-variant">Ledger Progress</p>
            <p className="font-display text-[20px] font-bold text-on-surface mt-0.5">
              {summary.enteredCount} / {summary.total}
              <span className="text-[12px] font-medium text-on-surface-variant"> graded</span>
            </p>
          </div>
        </div>
      </section>

      {/* Filter & Actions Bar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-surface-container-low rounded-xl border border-outline-variant/40 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All Students' },
              { id: 'entered', label: 'Entered' },
              { id: 'pending', label: 'Pending' },
              { id: 'below_pass', label: 'Below Pass' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 min-h-[38px] transition-colors ${
                filter === tab.id
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student or roll..."
              aria-label="Search marks ledger"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-[13px] text-on-surface placeholder:text-outline focus:outline-2 focus:outline-primary min-h-[42px]"
            />
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[12px] font-semibold text-on-surface hover:bg-surface-container-low transition-colors min-h-[42px] inline-flex items-center gap-1.5 shrink-0"
          >
            <span className="material-symbols-outlined text-[17px]">download</span>
            <span>CSV</span>
          </button>
        </div>
      </section>

      {/* Marks Entry Ledger */}
      <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <span className="material-symbols-outlined text-[32px] text-outline">fact_check</span>
            <p className="text-[14px] font-semibold text-on-surface mt-2">
              No students match this filter
            </p>
            <p className="text-[12px] text-on-surface-variant mt-1">
              Switch back to All Students or clear the search input.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-outline-variant/30">
            {/* Table Header on Tablet/Desktop */}
            <div className="hidden sm:grid sm:grid-cols-12 items-center px-5 py-3 bg-surface-container-low/70 text-[11px] font-semibold text-on-surface-variant border-b border-outline-variant/35">
              <div className="col-span-5">Roll &amp; Student</div>
              <div className="col-span-3">Marks (Max {activeClass.maxMarks})</div>
              <div className="col-span-2 text-center">Absent</div>
              <div className="col-span-2 text-right">Grade &amp; Result</div>
            </div>

            {filteredStudents.map((student) => {
              const entry = currentLedger?.marks[student.id] ?? {
                obtained: null,
                isAbsent: false,
              };
              const gradeInfo = calculateGrade(
                entry.obtained,
                entry.isAbsent,
                activeClass.maxMarks,
                activeClass.passMarks
              );
              const pct =
                !entry.isAbsent && entry.obtained !== null
                  ? Math.round((entry.obtained / activeClass.maxMarks) * 100)
                  : null;

              return (
                <div
                  key={student.id}
                  className="px-4 sm:px-5 py-3.5 grid grid-cols-1 sm:grid-cols-12 items-center gap-3 hover:bg-surface-container-low/40 transition-colors"
                >
                  {/* Student Info */}
                  <div className="sm:col-span-5 flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-surface-container text-primary font-mono text-[12px] font-semibold flex items-center justify-center shrink-0 tabular-nums">
                      {student.rollNo}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-on-surface truncate">
                        {student.name}
                      </p>
                      <p className="text-[12px] text-on-surface-variant truncate">
                        s/o {student.fatherName}
                      </p>
                    </div>
                  </div>

                  {/* Mobile Compact Controls Row / Desktop Columns */}
                  <div className="sm:col-span-7 grid grid-cols-12 items-center gap-2">
                    <div className="col-span-5 sm:col-span-5 flex items-center gap-1.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={activeClass.maxMarks}
                        disabled={isLocked || entry.isAbsent}
                        value={
                          entry.isAbsent
                            ? ''
                            : entry.obtained === null
                              ? ''
                              : String(entry.obtained)
                        }
                        placeholder={entry.isAbsent ? 'AB' : '—'}
                        aria-label={`Marks for ${student.name}`}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            onUpdateMark(activeExam.id, activeClass.id, student.id, null, false);
                            return;
                          }
                          const parsed = Number.parseInt(raw, 10);
                          if (Number.isNaN(parsed)) return;
                          const clamped = Math.max(0, Math.min(activeClass.maxMarks, parsed));
                          onUpdateMark(activeExam.id, activeClass.id, student.id, clamped, false);
                        }}
                        className="w-20 px-2.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/60 text-[14px] font-semibold text-on-surface text-center tabular-nums focus:outline-2 focus:outline-primary disabled:opacity-55 min-h-[42px]"
                      />
                      <span className="text-[12px] text-on-surface-variant tabular-nums">
                        / {activeClass.maxMarks}
                      </span>
                    </div>

                    <div className="col-span-3 sm:col-span-3 flex justify-center">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() =>
                          onUpdateMark(
                            activeExam.id,
                            activeClass.id,
                            student.id,
                            entry.isAbsent ? null : null,
                            !entry.isAbsent
                          )
                        }
                        aria-pressed={entry.isAbsent}
                        className={`px-3 py-2 rounded-lg text-[12px] font-semibold min-h-[40px] transition-colors border disabled:opacity-55 ${
                          entry.isAbsent
                            ? 'bg-error-container text-on-error-container border-error/30'
                            : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant/50 hover:bg-surface-container-low'
                        }`}
                      >
                        AB
                      </button>
                    </div>

                    <div className="col-span-4 sm:col-span-4 text-right tabular-nums">
                      {gradeInfo.grade === '—' ? (
                        <span className="text-[12px] text-outline font-medium">Pending</span>
                      ) : (
                        <div>
                          <span
                            className={`text-[13px] font-bold ${
                              gradeInfo.tone === 'emerald'
                                ? 'text-primary'
                                : gradeInfo.tone === 'amber'
                                  ? 'text-secondary'
                                  : 'text-error'
                            }`}
                          >
                            {gradeInfo.grade}
                            {pct !== null ? ` · ${pct}%` : ''}
                          </span>
                          <p
                            className={`text-[11px] font-medium ${
                              gradeInfo.passed ? 'text-on-surface-variant' : 'text-error'
                            }`}
                          >
                            {entry.isAbsent ? 'Absent' : gradeInfo.passed ? 'Pass' : 'Below Pass'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Ledger Submission Bar */}
      <section className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-[12px] text-on-surface-variant">
          {isLocked ? (
            <span>
              This ledger is verified and locked for EMIS reporting. Reopen only if principal
              revision is required.
            </span>
          ) : (
            <span>
              Save progress anytime as draft, or submit final verified marks to the EMIS ledger.
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isLocked ? (
            <button
              type="button"
              onClick={() => onReopenLedger(activeExam.id, activeClass.id)}
              className="px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-[13px] font-semibold hover:bg-surface-container transition-colors min-h-[44px] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px]">lock_open</span>
              <span>Reopen for Revision</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onSaveDraft(activeExam.id, activeClass.id)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface text-[13px] font-semibold hover:bg-surface-container transition-colors min-h-[44px] whitespace-nowrap"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold hover:bg-primary transition-colors min-h-[44px] whitespace-nowrap inline-flex items-center gap-1.5 shadow-[0_2px_6px_rgba(6,95,70,0.22)]"
              >
                <span className="material-symbols-outlined text-[18px]">task_alt</span>
                <span>Submit to EMIS</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Submission Verification Modal */}
      {confirmSubmitOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm EMIS Marks Submission"
          onClick={() => setConfirmSubmitOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl shadow-xl border border-outline-variant/40 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1.5 bg-outline-variant rounded-full mx-auto" />
            <div>
              <h3 className="font-display text-[19px] font-bold text-on-surface">
                Confirm EMIS Marks Submission
              </h3>
              <p className="text-[13px] text-on-surface-variant mt-1">
                {activeExam.title} · {activeClass.grade} {activeClass.section} ({activeClass.subject})
              </p>
            </div>

            <div className="rounded-xl bg-surface-container-low p-4 space-y-2 text-[13px] tabular-nums">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Students Graded</span>
                <span className="font-semibold text-on-surface">
                  {summary.enteredCount} / {summary.total}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Class Average</span>
                <span className="font-semibold text-on-surface">
                  {summary.averageMarks} / {activeClass.maxMarks} ({summary.averagePct}%)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Exam Absentees (AB)</span>
                <span className="font-semibold text-on-surface">{summary.absentCount}</span>
              </div>
              {summary.pendingCount > 0 && (
                <p className="text-[12px] font-medium text-secondary pt-1">
                  Note: {summary.pendingCount} student{summary.pendingCount > 1 ? 's' : ''} still have
                  blank scores.
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-surface-container-low text-on-surface text-[13px] font-semibold hover:bg-surface-container transition-colors min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSubmitLedger(activeExam.id, activeClass.id);
                  setConfirmSubmitOpen(false);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold hover:bg-primary transition-colors min-h-[44px]"
              >
                Confirm &amp; Lock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

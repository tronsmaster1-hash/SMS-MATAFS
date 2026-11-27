import { ProgressRing } from '../components/ProgressRing';
import { TODAY_DATE } from '../data/seedData';
import {
  AttendanceDayRecord,
  ClassSection,
  ExamCycle,
  ExamLedger,
  NotificationItem,
  SchoolContext,
  Student,
  TabId,
  TeacherProfile,
  UserRole,
} from '../types';
import { summarizeAttendance, summarizeExamLedger } from '../utils/grading';

interface DashboardScreenProps {
  school: SchoolContext;
  role: UserRole;
  teacher: TeacherProfile;
  assignedClassIds?: string[];
  subjectScope?: string;
  classes: ClassSection[];
  students: Student[];
  attendanceRecords: Record<string, AttendanceDayRecord>;
  examLedgers: Record<string, ExamLedger>;
  examCycles: ExamCycle[];
  notifications: NotificationItem[];
  nsbClosingBalance: number;
  pendingLeavesCount: number;
  onNavigate: (tab: TabId, classId?: string) => void;
}

const PRINCIPAL_SHORTCUTS: {
  id: TabId;
  title: string;
  subtitle: string;
  icon: string;
}[] = [
  { id: 'admission-form', title: 'Admission Form', subtitle: 'A4 print & Class 9th+', icon: 'assignment_ind' },
  { id: 'timetable', title: 'Timetable', subtitle: '0 conflicts · Mon–Sat', icon: 'calendar_month' },
  { id: 'gazette', title: 'Gazette & Certs', subtitle: 'Result cards & SLC', icon: 'workspace_premium' },
  { id: 'finance', title: 'NSB & Fees', subtitle: 'Cashbook & challans', icon: 'account_balance_wallet' },
  { id: 'attendance-register', title: 'Monthly Register', subtitle: 'Form SED-ATT-03B', icon: 'fact_check' },
  { id: 'leave-audit', title: 'Staff, Leaves & Audit', subtitle: 'Staff Gmails & HRMIS', icon: 'verified_user' },
  { id: 'id-cards', title: 'CR-80 ID Cards', subtitle: 'A4 2×4 print sheet', icon: 'badge' },
  { id: 'inventory', title: 'Stock Register', subtitle: 'Labs & NSB assets', icon: 'inventory_2' },
  { id: 'compliance', title: 'Photo Compliance', subtitle: 'Crest & CR-80 check', icon: 'photo_camera' },
];

const TEACHER_SHORTCUTS: {
  id: TabId;
  title: string;
  subtitle: string;
  icon: string;
}[] = [
  { id: 'classes', title: 'My Classes', subtitle: 'Assigned sections & roll', icon: 'groups' },
  { id: 'attendance', title: 'Take Attendance', subtitle: 'Daily class roll call', icon: 'event_available' },
  { id: 'attendance-register', title: 'Monthly Register', subtitle: 'Form SED-ATT-03B', icon: 'fact_check' },
  { id: 'marks', title: 'Enter Marks', subtitle: 'Exam marks ledger', icon: 'edit_square' },
  { id: 'timetable', title: 'My Timetable', subtitle: 'Assigned period schedule', icon: 'calendar_month' },
  { id: 'leave-audit', title: 'My Leave & E-File', subtitle: 'Apply leave & service card', icon: 'verified_user' },
];

export function DashboardScreen({
  school,
  role,
  teacher,
  assignedClassIds,
  subjectScope,
  classes,
  students,
  attendanceRecords,
  examLedgers,
  examCycles,
  notifications,
  nsbClosingBalance,
  pendingLeavesCount,
  onNavigate,
}: DashboardScreenProps) {
  const isTeacher = role === 'teacher';
  const activeExam = examCycles[0];

  // For Teacher role, filter classes strictly to assignedClassIds if specified
  const scopedClasses =
    isTeacher && assignedClassIds && assignedClassIds.length > 0
      ? classes.filter((c) => assignedClassIds.includes(c.id))
      : classes;

  const effectiveClasses = scopedClasses.length > 0 ? scopedClasses : classes;
  const scopedStudents = isTeacher
    ? students.filter((s) => effectiveClasses.some((c) => c.id === s.classId))
    : students;

  const classStats = effectiveClasses.map((cls) => {
    const classStudents = scopedStudents.filter((s) => s.classId === cls.id);
    const todayRec = attendanceRecords[`${TODAY_DATE}::${cls.id}`];
    const att = summarizeAttendance(classStudents, todayRec);
    const ledger = examLedgers[`${activeExam.id}::${cls.id}`];
    const marks = summarizeExamLedger(classStudents, ledger, cls.maxMarks, cls.passMarks);
    return { cls, classStudents, att, marks };
  });

  const submittedAttendanceCount = classStats.filter((c) => c.att.submittedAt !== null).length;
  const totalPresentOrLate = classStats.reduce((sum, c) => sum + c.att.present + c.att.late, 0);
  const overallAttendancePct =
    scopedStudents.length > 0
      ? Math.round((totalPresentOrLate / scopedStudents.length) * 100)
      : 0;

  const pendingLedgers = classStats.filter((c) => c.marks.submittedAt === null);
  const shortcuts = isTeacher ? TEACHER_SHORTCUTS : PRINCIPAL_SHORTCUTS;

  return (
    <div className="space-y-6">
      {/* Greeting & Institutional Context */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-on-surface-variant">
            Thursday, Nov 26, 2026 · {school.academicYear} · {school.schoolCode} ·{' '}
            <span className="text-primary font-semibold">
              {isTeacher ? 'Teacher Portal (Classroom Scope)' : 'Principal Operational Console'}
            </span>
          </p>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold text-on-surface tracking-tight mt-1 text-balance">
            Assalam-o-Alaikum, {teacher.name}
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            {teacher.designation} ({teacher.bps}) · {school.name} (EMIS {school.emisCode})
            {isTeacher && subjectScope ? ` · Subject: ${subjectScope}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => onNavigate('attendance', pendingAttendanceClassId(classStats))}
            className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold hover:bg-primary transition-colors min-h-[44px] inline-flex items-center gap-1.5 whitespace-nowrap shadow-[0_2px_6px_rgba(6,95,70,0.2)]"
          >
            <span className="material-symbols-outlined text-[18px]">event_available</span>
            <span>Take Attendance</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onNavigate('marks', pendingLedgers[0]?.cls.id ?? effectiveClasses[0].id)
            }
            className="px-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/70 text-on-surface text-[13px] font-semibold hover:bg-surface-container-low transition-colors min-h-[44px] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">edit_square</span>
            <span>Enter Marks</span>
          </button>
        </div>
      </section>

      {/* Primary KPI Strip — Strictly Isolated Between Principal & Teacher */}
      <section aria-label="Daily Key Metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-on-surface-variant">
              {isTeacher ? 'Assigned Roll Call' : "Today's Presence"}
            </p>
            <p className="font-display text-[22px] font-bold text-on-surface tabular-nums mt-0.5">
              {overallAttendancePct}%
            </p>
            <p className="text-[11px] text-on-surface-variant mt-1 tabular-nums">
              {submittedAttendanceCount} of {effectiveClasses.length} rolls submitted
            </p>
          </div>
          <ProgressRing value={overallAttendancePct} size={52} strokeWidth={5} />
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] flex flex-col justify-between">
          <p className="text-[12px] font-medium text-on-surface-variant">Marks Submissions</p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-[22px] font-bold text-on-surface tabular-nums">
              {pendingLedgers.length}
            </span>
            <span className="text-[12px] font-medium text-secondary">
              {pendingLedgers.length === 1 ? 'ledger due' : 'ledgers due'}
            </span>
          </div>
          <p className="text-[11px] text-on-surface-variant mt-1">{activeExam.deadlineLabel}</p>
        </div>

        {isTeacher ? (
          <button
            type="button"
            onClick={() => onNavigate('classes', effectiveClasses[0]?.id)}
            className="text-left bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] hover:bg-surface-container-low/50 transition-colors flex flex-col justify-between"
          >
            <p className="text-[12px] font-medium text-on-surface-variant">Assigned Sections</p>
            <p className="font-display text-[20px] font-bold text-primary tabular-nums mt-1">
              {effectiveClasses.length} Classes · {scopedStudents.length} Students
            </p>
            <p className="text-[11px] text-on-surface-variant mt-1">
              {subjectScope ?? teacher.designation}
            </p>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('finance')}
            className="text-left bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] hover:bg-surface-container-low/50 transition-colors flex flex-col justify-between"
          >
            <p className="text-[12px] font-medium text-on-surface-variant">NSB Ledger Balance</p>
            <p className="font-display text-[20px] font-bold text-primary tabular-nums mt-1">
              PKR {(nsbClosingBalance / 1000000).toFixed(2)}M
            </p>
            <p className="text-[11px] text-on-surface-variant mt-1 tabular-nums">
              PKR {nsbClosingBalance.toLocaleString()} closing
            </p>
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('leave-audit')}
          className="text-left bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] hover:bg-surface-container-low/50 transition-colors flex flex-col justify-between"
        >
          <p className="text-[12px] font-medium text-on-surface-variant">
            {isTeacher ? 'Biometric & Leave Balance' : 'Leave Queue (Principal)'}
          </p>
          <p className="font-display text-[20px] font-bold text-on-surface tabular-nums mt-1">
            {isTeacher
              ? `${teacher.casualLeaveTotal - teacher.casualLeaveUsed} CL Left`
              : `${pendingLeavesCount} Pending`}
          </p>
          <p className="text-[11px] text-primary font-medium mt-1">
            {isTeacher ? `${teacher.biometricStatus} · Apply Leave` : 'Tap to approve/reject leaves'}
          </p>
        </button>
      </section>

      {/* Role-Exclusive Modules Grid */}
      <section aria-label="Role Modules" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[16px] font-bold text-on-surface">
            {isTeacher ? 'Teacher Allowed Actions' : 'School Administration & Print Modules'}
          </h2>
          <span className="text-[12px] text-on-surface-variant">
            Session Scope: {isTeacher ? `${teacher.designation} (${teacher.bps})` : 'Principal / HM (BPS-18)'}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {shortcuts.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onNavigate(m.id)}
              className="text-left p-3.5 rounded-2xl bg-surface-container-lowest border border-outline-variant/40 hover:bg-surface-container-low transition-colors flex items-start gap-3 min-h-[72px]"
            >
              <span className="material-symbols-outlined text-[21px] text-primary shrink-0 mt-0.5">
                {m.icon}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-on-surface truncate">{m.title}</p>
                <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">{m.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                {isTeacher ? 'My Assigned Teaching Schedule' : "Today's School Teaching Schedule"}
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                {effectiveClasses.length} active sections · Tap any class to mark attendance or grades
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('classes')}
              className="text-[12px] font-semibold text-primary hover:underline whitespace-nowrap min-h-[36px] px-2"
            >
              View Rosters
            </button>
          </div>

          <div className="divide-y divide-outline-variant/30">
            {classStats.map(({ cls, classStudents, att }) => {
              const isSubmitted = att.submittedAt !== null;
              return (
                <div
                  key={cls.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-surface-container-low/50 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-surface-container text-primary font-display font-bold text-[14px] flex flex-col items-center justify-center shrink-0 tabular-nums">
                      <span className="text-[10px] font-medium text-on-surface-variant leading-none">
                        P{cls.periodNumber}
                      </span>
                      <span className="leading-tight">{cls.id}</span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-on-surface">
                        {cls.grade} {cls.section} · {cls.subject}
                      </h3>
                      <p className="text-[12px] text-on-surface-variant mt-0.5 tabular-nums">
                        {cls.scheduleTime} · {cls.room} · {classStudents.length} students
                      </p>
                      <div className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium">
                        {isSubmitted ? (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <span className="material-symbols-outlined text-[15px]">check_circle</span>
                            <span>
                              Roll call submitted ({att.present}/{att.total} present · {att.submittedAt})
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-secondary">
                            <span className="material-symbols-outlined text-[15px]">pending_actions</span>
                            <span>Attendance awaiting submission</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 sm:ml-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('attendance', cls.id)}
                      className={`px-3 py-2 rounded-lg text-[12px] font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
                        isSubmitted
                          ? 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                          : 'bg-primary-container text-on-primary hover:bg-primary'
                      }`}
                    >
                      {isSubmitted ? 'View Roll' : 'Mark Roll'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('marks', cls.id)}
                      className="px-3 py-2 rounded-lg text-[12px] font-semibold bg-surface-container-low text-on-surface hover:bg-surface-container min-h-[40px] whitespace-nowrap transition-colors"
                    >
                      Marks
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-5">
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[17px] font-bold text-on-surface">
                  Mid-Term Marks Queue
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  {activeExam.title} · {activeExam.deadlineLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('marks')}
                className="text-[12px] font-semibold text-primary hover:underline whitespace-nowrap min-h-[36px] px-2"
              >
                Open Marks
              </button>
            </div>

            <div className="divide-y divide-outline-variant/30">
              {classStats.map(({ cls, marks }) => {
                const isLocked = marks.submittedAt !== null;
                const progressPct =
                  marks.total > 0 ? Math.round((marks.enteredCount / marks.total) * 100) : 0;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => onNavigate('marks', cls.id)}
                    className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-container-low/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14px] font-semibold text-on-surface truncate">
                          {cls.grade}-{cls.section.replace('Section ', '')} · {cls.subject}
                        </p>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap ${
                            isLocked ? 'text-primary' : 'text-secondary'
                          }`}
                        >
                          {isLocked ? 'Submitted' : `${marks.pendingCount} pending`}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full bg-surface-container rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isLocked ? 'bg-primary-container' : 'bg-secondary-container'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-on-surface-variant mt-1 tabular-nums">
                        {marks.enteredCount}/{marks.total} graded · Max {cls.maxMarks} marks
                      </p>
                    </div>
                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0">
                      chevron_right
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 shadow-[0_1px_4px_rgba(19,27,46,0.04)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-outline-variant/35">
              <h2 className="font-display text-[16px] font-bold text-on-surface">
                Institutional Circulars
              </h2>
            </div>
            <div className="divide-y divide-outline-variant/30">
              {notifications.slice(0, 3).map((item) => (
                <div key={item.id} className="px-5 py-3.5">
                  <p className="text-[11px] font-medium text-on-surface-variant">
                    {item.timestamp}
                  </p>
                  <p className="text-[13px] font-semibold text-on-surface mt-0.5">{item.title}</p>
                  <p className="text-[12px] text-on-surface-variant mt-1 leading-relaxed">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function pendingAttendanceClassId(
  classStats: { cls: ClassSection; att: { submittedAt: string | null } }[]
) {
  return classStats.find((c) => c.att.submittedAt === null)?.cls.id ?? classStats[0]?.cls.id;
}

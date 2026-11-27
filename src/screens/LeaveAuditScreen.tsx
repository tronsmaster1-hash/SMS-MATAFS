import { useMemo, useState } from 'react';
import { isValidGmailAddress } from '../config/authConfig';
import {
  AuditLogEntry,
  LeaveRequest,
  ManagedTeacherAssignment,
  SchoolContext,
  TeacherProfile,
  UserRole,
} from '../types';

interface LeaveAuditScreenProps {
  school: SchoolContext & { id?: string };
  teacher: TeacherProfile;
  role: UserRole;
  leaveRequests: LeaveRequest[];
  auditLogs: AuditLogEntry[];
  campusTeachers?: ManagedTeacherAssignment[];
  initialSubTab?: 'leaves' | 'staff' | 'efile' | 'audit';
  onDecideLeave: (leaveId: string, decision: 'approved' | 'rejected') => void;
  onApplyLeave: (req: Omit<LeaveRequest, 'id' | 'status'>) => void;
  onUpdateTeacherLoginGmail?: (teacherId: string, loginGmail: string) => boolean;
  onCreateCampusStaff?: (staff: Omit<ManagedTeacherAssignment, 'id' | 'history'>) => boolean;
  onShowToast: (msg: string) => void;
}

export function LeaveAuditScreen({
  school,
  teacher,
  role,
  leaveRequests,
  auditLogs,
  campusTeachers = [],
  initialSubTab = 'leaves',
  onDecideLeave,
  onApplyLeave,
  onUpdateTeacherLoginGmail,
  onCreateCampusStaff,
  onShowToast,
}: LeaveAuditScreenProps) {
  const [subTab, setSubTab] = useState<'leaves' | 'staff' | 'efile' | 'audit'>(initialSubTab);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editingStaffGmail, setEditingStaffGmail] = useState('');
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmpId, setNewStaffEmpId] = useState('');
  const [newStaffDesignation, setNewStaffDesignation] = useState('SST Science');
  const [newStaffBps, setNewStaffBps] = useState('BPS-16');
  const [newStaffCnic, setNewStaffCnic] = useState('');
  const [newStaffClassId, setNewStaffClassId] = useState('8-A');
  const [newStaffSubject, setNewStaffSubject] = useState('General Science');
  const [newStaffGmail, setNewStaffGmail] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [applyOpen, setApplyOpen] = useState(false);

  const [leaveType, setLeaveType] = useState<LeaveRequest['leaveType']>('Casual Leave');
  const [fromDate, setFromDate] = useState('2026-12-04');
  const [toDate, setToDate] = useState('2026-12-05');
  const [reason, setReason] = useState('');
  const [substitute, setSubstitute] = useState('Dr. Kamran Rashid (SST Physics)');

  const isTeacher = role === 'teacher';
  const visibleLeaveRequests = useMemo(
    () =>
      isTeacher
        ? leaveRequests.filter((lv) => lv.applicantEmpId === teacher.employeeId)
        : leaveRequests,
    [isTeacher, leaveRequests, teacher.employeeId]
  );

  const effectiveSubTab = isTeacher && (subTab === 'audit' || subTab === 'staff') ? 'leaves' : subTab;

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.actorName.toLowerCase().includes(q) ||
        l.actionType.toLowerCase().includes(q) ||
        l.targetEntity.toLowerCase().includes(q) ||
        l.hash.toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      onShowToast('Please provide a brief leave reason');
      return;
    }
    onApplyLeave({
      applicantName: teacher.name,
      applicantEmpId: teacher.employeeId,
      applicantBps: teacher.bps,
      designation: teacher.designation,
      leaveType,
      fromDate,
      toDate,
      days: 2,
      reason: reason.trim(),
      substitute,
    });
    setApplyOpen(false);
    setReason('');
  };

  const handleAddStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateCampusStaff || !newStaffName.trim() || !newStaffEmpId.trim()) return;
    const ok = onCreateCampusStaff({
      empId: newStaffEmpId.trim(),
      name: newStaffName.trim(),
      designation: newStaffDesignation.trim() || 'SST',
      bps: newStaffBps.trim() || 'BPS-16',
      cnic: newStaffCnic.trim() || '35202-0000000-1',
      loginGmail: newStaffGmail.trim().toLowerCase(),
      schoolId: school.id ?? 'sch-ghs-1',
      classId: newStaffClassId.trim() || '8-A',
      assignedClassIds: [newStaffClassId.trim() || '8-A'],
      section: 'Section A',
      subject: newStaffSubject.trim() || 'General',
      status: 'Active',
    });
    if (ok) {
      setAddStaffOpen(false);
      setNewStaffName('');
      setNewStaffEmpId('');
      setNewStaffCnic('');
      setNewStaffGmail('');
    }
  };

  const tabs = isTeacher
    ? [
        { id: 'leaves', label: 'My Leave Requests' },
        { id: 'efile', label: 'My Personnel E-File' },
      ]
    : [
        { id: 'leaves', label: 'Leave Queue' },
        { id: 'staff', label: `Staff & Login Gmails (${campusTeachers.length})` },
        { id: 'efile', label: 'Personnel E-File' },
        { id: 'audit', label: `Audit Logs (${auditLogs.length})` },
      ];

  return (
    <div className="space-y-5">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-on-surface-variant">
            {school.name} · EMIS {school.emisCode} ·{' '}
            {isTeacher ? 'Teacher Service & Leave Portal' : 'HRMIS & Security Governance'}
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            {isTeacher
              ? 'My Leave Applications & Personnel E-File'
              : 'Leave Management, Personnel E-File & Audit Logs'}
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="HRMIS and Audit Tabs"
          className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40 overflow-x-auto no-scrollbar"
        >
          {tabs.map((tab) => {
            const active = effectiveSubTab === tab.id;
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

      {/* TAB 1: LEAVE QUEUE */}
      {effectiveSubTab === 'leaves' && (
        <div className="space-y-5">
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
              <p className="text-[12px] text-on-surface-variant">Casual Leave Balance</p>
              <p className="font-display text-[22px] font-bold text-primary mt-0.5">
                {teacher.casualLeaveTotal - teacher.casualLeaveUsed} / {teacher.casualLeaveTotal} days
              </p>
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
              <p className="text-[12px] text-on-surface-variant">Medical Leave Balance</p>
              <p className="font-display text-[22px] font-bold text-on-surface mt-0.5">
                {teacher.medicalLeaveTotal - teacher.medicalLeaveUsed} / {teacher.medicalLeaveTotal} days
              </p>
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 flex items-center justify-between gap-2">
              <div>
                <p className="text-[12px] text-on-surface-variant">Earned Leave</p>
                <p className="font-display text-[22px] font-bold text-on-surface mt-0.5">
                  {teacher.earnedLeaveBalance} days
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApplyOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[40px]"
              >
                + Apply Leave
              </button>
            </div>
          </section>

          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[17px] font-bold text-on-surface">
                  {isTeacher ? 'My Submitted Leave Requests' : 'Leave Applications & Headmaster Approval Queue'}
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  {role === 'super-admin'
                    ? 'Active Role: Provincial Super Admin (BPS-20) — Full Approval Authority'
                    : role === 'headmaster'
                      ? 'Active Role: Senior Headmaster (BPS-18) — Authorized to Approve/Reject'
                      : 'Active Role: Teacher (BPS-16) — Principal approval required (sign out to switch Gmail)'}
                </p>
              </div>
            </div>

            <div className="divide-y divide-outline-variant/30">
              {visibleLeaveRequests.length === 0 ? (
                <p className="px-5 py-8 text-center text-[13px] text-on-surface-variant">
                  No leave applications filed yet for {teacher.name}.
                </p>
              ) : (
                visibleLeaveRequests.map((lv) => (
                  <div
                    key={lv.id}
                    className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[12px] font-bold text-primary">{lv.id}</span>
                        <span className="text-[12px] font-semibold text-on-surface">
                          · {lv.leaveType} ({lv.days} days)
                        </span>
                        <span className="text-[12px] text-on-surface-variant tabular-nums">
                          · {lv.fromDate} to {lv.toDate}
                        </span>
                      </div>
                      <h3 className="text-[15px] font-bold text-on-surface">
                        {lv.applicantName}{' '}
                        <span className="text-[12px] font-normal text-on-surface-variant">
                          ({lv.applicantEmpId} · {lv.designation} · {lv.applicantBps})
                        </span>
                      </h3>
                      <p className="text-[12px] text-on-surface-variant">{lv.reason}</p>
                      <p className="text-[11px] text-on-surface-variant">
                        Substitute Arrangement: <strong className="text-on-surface">{lv.substitute}</strong>
                        {lv.attachment ? ` · Attachment: ${lv.attachment}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {lv.status === 'pending' ? (
                        isTeacher ? (
                          <span className="text-[12px] font-semibold text-secondary">
                            Pending Principal Review
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onDecideLeave(lv.id, 'rejected')}
                              className="px-3.5 py-2 rounded-xl bg-surface-container-low text-error text-[12px] font-semibold hover:bg-error-container/40 min-h-[40px]"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => onDecideLeave(lv.id, 'approved')}
                              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[40px]"
                            >
                              Approve
                            </button>
                          </>
                        )
                      ) : (
                        <div className="text-right">
                          <span
                            className={`text-[12px] font-bold uppercase ${
                              lv.status === 'approved' ? 'text-primary' : 'text-error'
                            }`}
                          >
                            {lv.status}
                          </span>
                          {lv.reviewedBy && (
                            <p className="text-[11px] text-on-surface-variant">{lv.reviewedBy}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: CAMPUS STAFF & AUTHORIZED LOGIN GMAILS (PRINCIPAL / HM) */}
      {effectiveSubTab === 'staff' && !isTeacher && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Campus Staff Profiles &amp; Authorized Login Gmails
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Teachers posted to {school.name} can sign in ONLY using the exact Login Gmail saved on
                their profile here.
              </p>
            </div>
            {onCreateCampusStaff && (
              <button
                type="button"
                onClick={() => setAddStaffOpen(true)}
                className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5 shrink-0"
              >
                <span className="material-symbols-outlined text-[17px]">person_add</span>
                <span>Add Staff Profile</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            {campusTeachers.length === 0 ? (
              <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-6 text-center text-[13px] text-on-surface-variant">
                No teachers assigned to {school.name} yet.
              </div>
            ) : (
              campusTeachers.map((staff) => {
                const isEditing = editingStaffId === staff.id;
                const hasValidGmail = isValidGmailAddress(staff.loginGmail);
                return (
                  <article
                    key={staff.id}
                    className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] font-bold text-primary">
                          {staff.empId} · {staff.designation} ({staff.bps}) · CNIC {staff.cnic}
                        </p>
                        <h3 className="font-display text-[17px] font-bold text-on-surface mt-0.5">
                          {staff.name}
                        </h3>
                        <p className="text-[12px] text-on-surface-variant mt-0.5">
                          Classes:{' '}
                          <strong className="text-on-surface">
                            {(staff.assignedClassIds && staff.assignedClassIds.length > 0
                              ? staff.assignedClassIds
                              : [staff.classId]
                            ).join(', ')}
                          </strong>{' '}
                          · Subject: <strong className="text-on-surface">{staff.subject}</strong>
                        </p>
                        <p className="text-[12px] mt-1">
                          <span className="text-on-surface-variant">Authorized Login Gmail: </span>
                          {hasValidGmail ? (
                            <span className="font-mono font-bold text-primary">
                              {staff.loginGmail}
                            </span>
                          ) : (
                            <span className="font-semibold text-error">
                              Unassigned — Staff Login Blocked until Gmail is saved
                            </span>
                          )}
                        </p>
                      </div>

                      {onUpdateTeacherLoginGmail && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStaffId(isEditing ? null : staff.id);
                            setEditingStaffGmail(staff.loginGmail);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-primary-fixed/45 text-primary text-[12px] font-semibold min-h-[40px] inline-flex items-center gap-1 self-start sm:self-center"
                        >
                          <span className="material-symbols-outlined text-[15px]">mail</span>
                          <span>{isEditing ? 'Close Editor' : 'Edit Login Gmail'}</span>
                        </button>
                      )}
                    </div>

                    {isEditing && onUpdateTeacherLoginGmail && (
                      <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/45 flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <input
                          type="email"
                          value={editingStaffGmail}
                          onChange={(e) => setEditingStaffGmail(e.target.value)}
                          placeholder="teacher.name@gmail.com (leave blank to revoke)"
                          aria-label={`Authorized Login Gmail for ${staff.name}`}
                          className="flex-1 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[13px] font-mono min-h-[40px]"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const ok = onUpdateTeacherLoginGmail(staff.id, editingStaffGmail);
                              if (ok) setEditingStaffId(null);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[40px]"
                          >
                            Save Login Gmail
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const ok = onUpdateTeacherLoginGmail(staff.id, '');
                              if (ok) {
                                setEditingStaffGmail('');
                                setEditingStaffId(null);
                              }
                            }}
                            className="px-3 py-2 rounded-xl bg-surface-container text-error text-[12px] font-semibold min-h-[40px]"
                          >
                            Revoke
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PERSONNEL E-FILE */}
      {effectiveSubTab === 'efile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                HRMIS Service Book &amp; E-File Timeline
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                {teacher.name} · {teacher.employeeId} · Personnel #{teacher.personnelNumber} · CNIC{' '}
                {teacher.cnic} · Login Gmail:{' '}
                <span className="font-mono font-semibold text-primary">{teacher.email}</span>
              </p>
            </div>
            <div className="p-5 space-y-4">
              {[
                {
                  date: '01 Jul 2025',
                  title: 'Annual Confidential Report (ACR / PER) Graded Outstanding',
                  detail: 'Countersigned by M. Tariq Mahmood (BPS-18) · AY 2024–25',
                },
                {
                  date: '15 Aug 2022',
                  title: 'Promoted / Upgradation to SST Mathematics (BPS-16)',
                  detail: 'SED Notification #SO(SE-II)2-14/2022 · Posted at GHS No. 1, Lahore',
                },
                {
                  date: '12 Feb 2018',
                  title: 'Initial Regular Appointment via PPSC Merit',
                  detail: 'Joined Govt High School No. 1, Lahore (EMIS 35210042)',
                },
              ].map((item) => (
                <div
                  key={item.date}
                  className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/35"
                >
                  <p className="font-mono text-[11px] font-bold text-primary">{item.date}</p>
                  <p className="text-[14px] font-bold text-on-surface mt-0.5">{item.title}</p>
                  <p className="text-[12px] text-on-surface-variant mt-0.5">{item.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Verified Document Locker (4)
              </h2>
            </div>
            <div className="divide-y divide-outline-variant/30 text-[13px]">
              {[
                { title: 'PPSC Appointment & Joining Order', code: 'DOC-EMP8842-01' },
                { title: 'M.Sc. Mathematics & B.Ed (HEC Attested)', code: 'DOC-EMP8842-02' },
                { title: 'NADRA CNIC & Domicile (Lahore)', code: 'DOC-EMP8842-03' },
                { title: 'PER / ACR Annual Dossier (2018–2025)', code: 'DOC-EMP8842-04' },
              ].map((doc) => (
                <div key={doc.code} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-on-surface">{doc.title}</p>
                    <p className="font-mono text-[11px] text-on-surface-variant">{doc.code}</p>
                  </div>
                  <span className="text-[11px] font-bold text-primary">Verified</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: CENTRALIZED SHA-256 AUDIT LOGS */}
      {effectiveSubTab === 'audit' && !isTeacher && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[13px] text-on-surface-variant">
              Immutable SHA-256 governance ledger recording all financial, academic, and RBAC transitions
            </p>
            <input
              type="search"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter actor, action, hash..."
              className="w-full sm:w-72 px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[13px] min-h-[44px]"
            />
          </div>

          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px] tabular-nums">
                <thead>
                  <tr className="bg-surface-container-low/70 border-b border-outline-variant/35 font-semibold text-on-surface-variant">
                    <th className="py-3 pl-5 pr-3">Timestamp</th>
                    <th className="py-3 px-3">Actor &amp; Role</th>
                    <th className="py-3 px-3">Action</th>
                    <th className="py-3 px-3">Target &amp; Transition</th>
                    <th className="py-3 pl-3 pr-5">SHA-256 Signature</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-surface-container-low/40">
                      <td className="py-3 pl-5 pr-3 font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-on-surface">{log.actorName}</p>
                        <p className="text-[11px] text-on-surface-variant">{log.actorRole}</p>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-primary whitespace-nowrap">
                        {log.actionType}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-on-surface">{log.targetEntity}</p>
                        <p className="text-[11px] text-on-surface-variant">{log.transition}</p>
                      </td>
                      <td className="py-3 pl-3 pr-5 font-mono text-[11px] text-on-surface-variant">
                        {log.hash}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Apply Leave Modal */}
      {applyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setApplyOpen(false)}
        >
          <form
            onSubmit={handleApplySubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-4"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              Submit Leave Application
            </h3>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Leave Type</span>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveRequest['leaveType'])}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              >
                <option value="Casual Leave">Casual Leave</option>
                <option value="Medical Leave">Medical Leave</option>
                <option value="Earned Leave">Earned Leave</option>
                <option value="Duty Leave">Duty Leave</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">From</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">To</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Substitute Faculty
              </span>
              <input
                type="text"
                value={substitute}
                onChange={(e) => setSubstitute(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Reason</span>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="State reason for leave..."
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setApplyOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Submit Application
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Campus Staff Modal (Principal / HM) */}
      {addStaffOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setAddStaffOpen(false)}
        >
          <form
            onSubmit={handleAddStaffSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-3.5"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              Add Campus Staff &amp; Authorized Login Gmail
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Full Name</span>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">EMP ID</span>
                <input
                  type="text"
                  required
                  value={newStaffEmpId}
                  onChange={(e) => setNewStaffEmpId(e.target.value)}
                  placeholder="EMP-9210"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Designation</span>
                <input
                  type="text"
                  value={newStaffDesignation}
                  onChange={(e) => setNewStaffDesignation(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">BPS</span>
                <input
                  type="text"
                  value={newStaffBps}
                  onChange={(e) => setNewStaffBps(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">CNIC</span>
                <input
                  type="text"
                  value={newStaffCnic}
                  onChange={(e) => setNewStaffCnic(e.target.value)}
                  placeholder="35202-..."
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Class</span>
                <input
                  type="text"
                  value={newStaffClassId}
                  onChange={(e) => setNewStaffClassId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Subject</span>
                <input
                  type="text"
                  value={newStaffSubject}
                  onChange={(e) => setNewStaffSubject(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Authorized Login Gmail * (Required for Staff Sign-In)
              </span>
              <input
                type="email"
                required
                value={newStaffGmail}
                onChange={(e) => setNewStaffGmail(e.target.value)}
                placeholder="staff.member@gmail.com"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] font-mono min-h-[44px]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddStaffOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Save Staff Profile
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

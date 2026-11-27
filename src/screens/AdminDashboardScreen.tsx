import { useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import {
  AdminPrincipalRecord,
  AuditLogEntry,
  AuthSession,
  LeaveRequest,
  ManagedSchool,
  ManagedTeacherAssignment,
} from '../types';
import { downloadCsv } from '../utils/grading';

interface AdminDashboardScreenProps {
  session: AuthSession;
  activeSchoolId: string;
  schools: ManagedSchool[];
  adminsPrincipals: AdminPrincipalRecord[];
  managedTeachers: ManagedTeacherAssignment[];
  leaveRequests: LeaveRequest[];
  auditLogs: AuditLogEntry[];
  liveAttendancePct: number;
  liveNsbBalance: number;
  liveFeeCollected: number;
  onSelectActiveSchool: (schoolId: string) => void;
  onShowToast: (msg: string) => void;
}

export function AdminDashboardScreen({
  session,
  activeSchoolId,
  schools,
  adminsPrincipals,
  managedTeachers,
  leaveRequests,
  auditLogs,
  liveAttendancePct,
  liveNsbBalance,
  liveFeeCollected,
  onSelectActiveSchool,
  onShowToast,
}: AdminDashboardScreenProps) {
  const [subTab, setSubTab] = useState<'overview' | 'staff' | 'audit'>('overview');
  const [campusSearch, setCampusSearch] = useState('');

  // Strictly scoped to ONLY schools assigned to this Admin's Gmail account
  const assignedSchools = useMemo(
    () => schools.filter((s) => session.assignedSchoolIds.includes(s.id)),
    [schools, session.assignedSchoolIds]
  );

  const assignedSchoolIdsSet = useMemo(
    () => new Set(assignedSchools.map((s) => s.id)),
    [assignedSchools]
  );

  const assignedEmisSet = useMemo(
    () => new Set(assignedSchools.map((s) => s.emisCode)),
    [assignedSchools]
  );

  const focusedSchool = useMemo(
    () =>
      assignedSchools.find((s) => s.id === activeSchoolId) ??
      assignedSchools[0] ??
      null,
    [assignedSchools, activeSchoolId]
  );

  const scopedPrincipals = useMemo(
    () =>
      adminsPrincipals.filter(
        (a) =>
          a.role === 'Principal / HM' &&
          a.assignedSchoolIds.some((id) => assignedSchoolIdsSet.has(id))
      ),
    [adminsPrincipals, assignedSchoolIdsSet]
  );

  const scopedTeachers = useMemo(
    () => managedTeachers.filter((t) => assignedSchoolIdsSet.has(t.schoolId)),
    [managedTeachers, assignedSchoolIdsSet]
  );

  const scopedAuditLogs = useMemo(
    () => auditLogs.filter((log) => assignedEmisSet.has(log.emisCode)),
    [auditLogs, assignedEmisSet]
  );

  const scopedLeaves = useMemo(() => {
    const teacherEmpIds = new Set(scopedTeachers.map((t) => t.empId));
    return leaveRequests.filter((lv) => teacherEmpIds.has(lv.applicantEmpId));
  }, [leaveRequests, scopedTeachers]);

  const scopedKpis = useMemo(() => {
    const activeAssigned = assignedSchools.filter((s) => s.status === 'Active');
    let studentsTotal = 0;
    let teachersTotal = 0;
    let feesTotal = 0;
    let nsbTotal = 0;
    let certsTotal = 0;
    let attSum = 0;

    for (const s of assignedSchools) {
      const isPrimary = s.id === 'sch-ghs-1';
      studentsTotal += s.studentCount;
      teachersTotal += s.teacherCount;
      feesTotal += isPrimary ? s.feeCollected + liveFeeCollected : s.feeCollected;
      nsbTotal += isPrimary ? liveNsbBalance : s.nsbBalance;
      certsTotal += s.certificatesIssued;
      if (s.status === 'Active') {
        attSum += isPrimary ? liveAttendancePct : s.attendancePct;
      }
    }

    const avgAtt =
      activeAssigned.length > 0 ? Number((attSum / activeAssigned.length).toFixed(1)) : 0;

    return {
      totalAssigned: assignedSchools.length,
      activeAssigned: activeAssigned.length,
      principalsCount: scopedPrincipals.length,
      teachersCount: Math.max(teachersTotal, scopedTeachers.length),
      studentsTotal,
      feesTotal,
      nsbTotal,
      certsTotal,
      avgAtt,
    };
  }, [
    assignedSchools,
    scopedPrincipals.length,
    scopedTeachers.length,
    liveFeeCollected,
    liveNsbBalance,
    liveAttendancePct,
  ]);

  const filteredAssignedSchools = useMemo(() => {
    const q = campusSearch.trim().toLowerCase();
    if (!q) return assignedSchools;
    return assignedSchools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.emisCode.toLowerCase().includes(q) ||
        s.schoolCode.toLowerCase().includes(q)
    );
  }, [assignedSchools, campusSearch]);

  const handleExportScopedCsv = () => {
    downloadCsv(`TaleemERP_Admin_Cluster_${session.empId}.csv`, [
      [
        'School Name',
        'EMIS Code',
        'School Code',
        'Status',
        'Principal / HM',
        'Students',
        'Teachers',
        'Attendance %',
        'NSB Balance (PKR)',
      ],
      ...assignedSchools.map((s) => {
        const hm = adminsPrincipals.find((a) => a.id === s.principalId);
        return [
          s.name,
          s.emisCode,
          s.schoolCode,
          s.status,
          hm?.name ?? 'Unassigned',
          String(s.studentCount),
          String(s.teacherCount),
          `${s.attendancePct}%`,
          String(s.nsbBalance),
        ];
      }),
    ]);
    onShowToast(`Exported scoped report for ${assignedSchools.length} assigned campuses`);
  };

  return (
    <div className="space-y-5">
      {/* Admin Scoped Header */}
      <section className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-primary">
            Admin Scoped Cluster Console · {session.gmail} · {session.bps}
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            {session.name} — Assigned Campuses Dashboard
          </h1>
          <p className="text-[12px] text-on-surface-variant mt-0.5">
            Strictly scoped to {assignedSchools.length} assigned school(s)
            {focusedSchool
              ? ` · Focused Campus: ${focusedSchool.name} (EMIS ${focusedSchool.emisCode})`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[11px] font-semibold text-on-surface-variant inline-flex items-center gap-1.5 min-h-[42px]">
            <span className="material-symbols-outlined text-[16px] text-primary">lock</span>
            <span>Cluster-Only Isolation (No Global Settings)</span>
          </div>
          <button
            type="button"
            onClick={handleExportScopedCsv}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[42px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">download</span>
            <span>Scoped Cluster CSV</span>
          </button>
        </div>
      </section>

      {/* Admin Scoped Sub-Tabs */}
      <nav
        role="tablist"
        aria-label="Admin Scoped Views"
        className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40 overflow-x-auto no-scrollbar"
      >
        {[
          { id: 'overview', label: `Assigned Campuses (${assignedSchools.length})` },
          {
            id: 'staff',
            label: `Scoped Staff & Principals (${scopedPrincipals.length + scopedTeachers.length})`,
          },
          { id: 'audit', label: `Scoped Leaves & Audit (${scopedAuditLogs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={subTab === t.id}
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-3.5 py-2 rounded-lg text-[12px] font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
              subTab === t.id
                ? 'bg-primary-container text-on-primary shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* SUB-TAB 1: SCOPED OVERVIEW & ASSIGNED CAMPUSES */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <ScopedKpi
              label="Assigned Schools"
              value={String(scopedKpis.totalAssigned)}
              sub={`${scopedKpis.activeAssigned} Active Campuses`}
              tone="primary"
            />
            <ScopedKpi
              label="Scoped Students"
              value={scopedKpis.studentsTotal.toLocaleString()}
              sub="Across Assigned Schools"
            />
            <ScopedKpi
              label="Cluster Attendance"
              value={`${scopedKpis.avgAtt}%`}
              sub="Active Assigned Avg"
              tone="primary"
            />
            <ScopedKpi
              label="Scoped NSB Pool"
              value={`PKR ${(scopedKpis.nsbTotal / 1000000).toFixed(2)}M`}
              sub={`Fees PKR ${(scopedKpis.feesTotal / 1000000).toFixed(2)}M`}
            />
          </section>

          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[17px] font-bold text-on-surface">
                  Assigned Campuses Oversight
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  Only schools explicitly assigned to {session.gmail} appear in this ledger
                </p>
              </div>
              <input
                type="search"
                value={campusSearch}
                onChange={(e) => setCampusSearch(e.target.value)}
                placeholder="Filter assigned campuses..."
                className="w-full sm:w-64 px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[40px]"
              />
            </div>

            {filteredAssignedSchools.length === 0 ? (
              <div className="px-6 py-10 text-center text-[13px] text-on-surface-variant">
                No assigned campuses match this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                  <thead>
                    <tr className="bg-surface-container-low/70 border-b border-outline-variant/35 text-[11px] font-semibold text-on-surface-variant">
                      <th className="py-3 pl-5 pr-3">School &amp; EMIS</th>
                      <th className="py-3 px-3">Principal / HM</th>
                      <th className="py-3 px-3 text-right">Students</th>
                      <th className="py-3 px-3 text-right">Attendance</th>
                      <th className="py-3 px-3 text-right">NSB Balance</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 pl-3 pr-5 text-right">Cluster Focus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/25">
                    {filteredAssignedSchools.map((s) => {
                      const principal = adminsPrincipals.find((a) => a.id === s.principalId);
                      const isFocused = focusedSchool?.id === s.id;
                      return (
                        <tr key={s.id} className={isFocused ? 'bg-primary-fixed/20' : ''}>
                          <td className="py-3.5 pl-5 pr-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg overflow-hidden border border-outline-variant/40 bg-white shrink-0">
                                <SafeImage
                                  src={s.crestImageUrl}
                                  alt={s.name}
                                  fallbackText="SCH"
                                  className="w-full h-full object-contain p-0.5"
                                />
                              </div>
                              <div>
                                <p className="font-semibold text-on-surface">{s.name}</p>
                                <p className="font-mono text-[11px] text-on-surface-variant">
                                  EMIS {s.emisCode} · {s.schoolCode} · {s.tehsil}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-on-surface-variant">
                            {principal?.name ?? 'Unassigned'}
                          </td>
                          <td className="py-3.5 px-3 text-right font-semibold">
                            {s.studentCount.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-3 text-right font-bold text-primary">
                            {s.status === 'Active' ? `${s.attendancePct}%` : '—'}
                          </td>
                          <td className="py-3.5 px-3 text-right font-semibold">
                            PKR {s.nsbBalance.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`text-[12px] font-bold ${
                                s.status === 'Active' ? 'text-primary' : 'text-secondary'
                              }`}
                            >
                              {s.status}
                            </span>
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right">
                            {isFocused ? (
                              <span className="text-[12px] font-bold text-primary">
                                Focused Campus
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSelectActiveSchool(s.id)}
                                className="px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface text-[12px] font-semibold hover:bg-surface-container"
                              >
                                Inspect Campus
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {focusedSchool && (
            <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Focused Campus Operational Summary
                </p>
                <h3 className="font-display text-[18px] font-bold text-on-surface">
                  {focusedSchool.name}
                </h3>
                <p className="text-[12px] text-on-surface-variant">
                  EMIS {focusedSchool.emisCode} · Board Code {focusedSchool.boardCode} ·{' '}
                  {focusedSchool.unionCouncil} · Shift: {focusedSchool.shift}
                </p>
              </div>
              <div className="bg-surface-container-low rounded-xl p-3.5 space-y-1 tabular-nums">
                <p className="text-[11px] font-semibold text-on-surface-variant">
                  Certificates &amp; Roll
                </p>
                <p className="text-[14px] font-bold text-on-surface">
                  {focusedSchool.studentCount.toLocaleString()} Students ·{' '}
                  {focusedSchool.teacherCount} Teachers
                </p>
                <p className="text-[12px] text-primary font-semibold">
                  {focusedSchool.certificatesIssued} Certificates Issued · {focusedSchool.academicYear}
                </p>
              </div>
            </section>
          )}
        </div>
      )}

      {/* SUB-TAB 2: SCOPED PRINCIPALS & TEACHING STAFF */}
      {subTab === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Assigned School Principals ({scopedPrincipals.length})
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Read-only cluster directory · Global postings managed by Super Admin
              </p>
            </div>
            <div className="divide-y divide-outline-variant/30">
              {scopedPrincipals.map((hm) => {
                const schoolName =
                  assignedSchools.find((s) => hm.assignedSchoolIds.includes(s.id))?.name ??
                  'Assigned Campus';
                return (
                  <div key={hm.id} className="px-5 py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-bold text-on-surface">{hm.name}</p>
                      <span className="text-[11px] font-mono font-bold text-primary">
                        {hm.empId} · {hm.bps}
                      </span>
                    </div>
                    <p className="text-[12px] text-on-surface-variant">{schoolName}</p>
                    <p className="text-[11px] text-on-surface-variant">
                      Login Gmail:{' '}
                      <span className="font-mono font-semibold text-primary">
                        {hm.loginGmail || 'Unassigned (Blocked)'}
                      </span>{' '}
                      · {hm.phone}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Scoped Faculty Roster ({scopedTeachers.length})
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Teachers currently posted inside your {assignedSchools.length} assigned campus(es)
              </p>
            </div>
            <div className="divide-y divide-outline-variant/30">
              {scopedTeachers.map((t) => {
                const sch = assignedSchools.find((s) => s.id === t.schoolId);
                return (
                  <div
                    key={t.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-[14px] font-bold text-on-surface">
                        {t.name}{' '}
                        <span className="text-[12px] font-normal text-on-surface-variant">
                          ({t.empId} · {t.designation} · {t.bps})
                        </span>
                      </p>
                      <p className="text-[12px] text-on-surface-variant mt-0.5">
                        {sch?.name ?? t.schoolId} · Class {t.classId} ({t.section}) · {t.subject}
                      </p>
                      <p className="text-[11px] text-on-surface-variant mt-0.5">
                        Login Gmail:{' '}
                        <span className="font-mono font-semibold text-primary">
                          {t.loginGmail || 'Unassigned (Blocked)'}
                        </span>
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-primary shrink-0">
                      {t.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 3: SCOPED LEAVES & AUDIT LOGS */}
      {subTab === 'audit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Scoped Faculty Leave Oversight ({scopedLeaves.length})
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Applications from staff in your assigned schools
              </p>
            </div>
            {scopedLeaves.length === 0 ? (
              <p className="px-5 py-8 text-[13px] text-on-surface-variant text-center">
                No faculty leave requests logged in your assigned schools.
              </p>
            ) : (
              <div className="divide-y divide-outline-variant/30">
                {scopedLeaves.map((lv) => (
                  <div key={lv.id} className="px-5 py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-primary">{lv.id}</span>
                      <span
                        className={`text-[11px] font-bold uppercase ${
                          lv.status === 'approved'
                            ? 'text-primary'
                            : lv.status === 'rejected'
                              ? 'text-error'
                              : 'text-secondary'
                        }`}
                      >
                        {lv.status}
                      </span>
                    </div>
                    <p className="text-[13px] font-bold text-on-surface">
                      {lv.applicantName} ({lv.applicantBps})
                    </p>
                    <p className="text-[12px] text-on-surface-variant">
                      {lv.leaveType} · {lv.fromDate} to {lv.toDate} ({lv.days}d)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Scoped Campus Audit Trail ({scopedAuditLogs.length})
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Filtered strictly to EMIS codes: {Array.from(assignedEmisSet).join(', ')}
              </p>
            </div>
            <div className="divide-y divide-outline-variant/25">
              {scopedAuditLogs.slice(0, 12).map((log) => (
                <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-bold text-primary">
                      {log.actionType} · EMIS {log.emisCode}
                    </p>
                    <p className="text-[13px] font-semibold text-on-surface truncate">
                      {log.targetEntity}
                    </p>
                    <p className="text-[11px] text-on-surface-variant">
                      {log.actorName} · {log.transition}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-on-surface-variant whitespace-nowrap">
                    {log.timestamp}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function ScopedKpi({
  label,
  value,
  sub,
  tone = 'default',
}: {
  label: string;
  value: string;
  sub: string;
  tone?: 'default' | 'primary';
}) {
  return (
    <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40">
      <p className="text-[11px] font-medium text-on-surface-variant">{label}</p>
      <p
        className={`font-display text-[20px] font-bold mt-1 ${
          tone === 'primary' ? 'text-primary' : 'text-on-surface'
        }`}
      >
        {value}
      </p>
      <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">{sub}</p>
    </div>
  );
}

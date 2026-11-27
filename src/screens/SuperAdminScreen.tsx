import { useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import { isValidGmailAddress, MASTER_SUPER_ADMIN_GMAIL, normalizeGmail } from '../config/authConfig';
import { ASSETS } from '../data/seedData';
import {
  AdminPrincipalRecord,
  AuditLogEntry,
  CertificateRecord,
  ManagedSchool,
  ManagedTeacherAssignment,
  RbacPermissionMatrixItem,
  Student,
  TabId,
  UserRole,
} from '../types';
import { downloadCsv } from '../utils/grading';

interface SuperAdminScreenProps {
  role: UserRole;
  activeSchoolId: string;
  schools: ManagedSchool[];
  adminsPrincipals: AdminPrincipalRecord[];
  managedTeachers: ManagedTeacherAssignment[];
  rbacMatrix: RbacPermissionMatrixItem[];
  auditLogs: AuditLogEntry[];
  students: Student[];
  certificates: CertificateRecord[];
  liveAttendancePct: number;
  liveNsbBalance: number;
  liveFeeCollected: number;
  onSelectActiveSchool: (schoolId: string) => void;
  onCreateSchool: (
    school: Omit<
      ManagedSchool,
      | 'id'
      | 'studentCount'
      | 'teacherCount'
      | 'attendancePct'
      | 'nsbBalance'
      | 'feeCollected'
      | 'certificatesIssued'
    >
  ) => void;
  onUpdateSchool: (schoolId: string, patch: Partial<ManagedSchool>) => void;
  onDeleteSchool: (schoolId: string) => void;
  onResetSchool: (schoolId: string, mode: 'clean' | 'baseline') => void;
  onCreateAdminPrincipal: (rec: Omit<AdminPrincipalRecord, 'id'>) => void;
  onUpdateAdminLoginGmail: (adminId: string, loginGmail: string) => boolean;
  onUpdateAdminSchools: (adminId: string, schoolIds: string[]) => void;
  onAssignPrincipalToSchool: (principalId: string, schoolId: string) => void;
  onToggleAdminStatus: (adminId: string) => void;
  onCreateTeacherAssignment: (t: Omit<ManagedTeacherAssignment, 'id' | 'history'>) => void;
  onUpdateTeacherAssignment: (
    teacherId: string,
    patch: Pick<ManagedTeacherAssignment, 'classId' | 'section' | 'subject'>
  ) => void;
  onTransferTeacher: (
    teacherId: string,
    toSchoolId: string,
    classId: string,
    section: string,
    subject: string,
    orderNo: string
  ) => void;
  onToggleRbacPermission: (permId: string, targetRole: 'headmaster' | 'teacher') => void;
  onNavigate: (tab: TabId) => void;
  onSwitchRole: (nextRole: UserRole) => void;
  onShowToast: (msg: string) => void;
}

export function SuperAdminScreen({
  role,
  activeSchoolId,
  schools,
  adminsPrincipals,
  managedTeachers,
  rbacMatrix,
  auditLogs,
  students,
  certificates,
  liveAttendancePct,
  liveNsbBalance,
  liveFeeCollected,
  onSelectActiveSchool,
  onCreateSchool,
  onUpdateSchool,
  onDeleteSchool,
  onResetSchool,
  onCreateAdminPrincipal,
  onUpdateAdminLoginGmail,
  onUpdateAdminSchools,
  onAssignPrincipalToSchool,
  onToggleAdminStatus,
  onCreateTeacherAssignment,
  onUpdateTeacherAssignment,
  onTransferTeacher,
  onToggleRbacPermission,
  onNavigate,
  onSwitchRole,
  onShowToast,
}: SuperAdminScreenProps) {
  const [subTab, setSubTab] = useState<
    'overview' | 'schools' | 'admins' | 'teachers' | 'rbac'
  >('overview');
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolStatusFilter, setSchoolStatusFilter] = useState<
    'ALL' | 'Active' | 'Inactive' | 'Archived'
  >('ALL');
  const [globalSearch, setGlobalSearch] = useState('');

  // Create / Edit School modal
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<ManagedSchool | null>(null);
  const [schName, setSchName] = useState('');
  const [schEmis, setSchEmis] = useState('');
  const [schCode, setSchCode] = useState('');
  const [schBoard, setSchBoard] = useState('1048');
  const [schDistrict, setSchDistrict] = useState('Lahore');
  const [schTehsil, setSchTehsil] = useState('Lahore City');
  const [schShift, setSchShift] = useState('Morning (08:00 AM – 01:30 PM)');
  const [schCrest, setSchCrest] = useState(ASSETS.crest);

  // Create Admin/Principal modal
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [admName, setAdmName] = useState('');
  const [admRole, setAdmRole] = useState<'District Admin' | 'Principal / HM'>('Principal / HM');
  const [admBps, setAdmBps] = useState('BPS-18');
  const [admEmpId, setAdmEmpId] = useState('');
  const [admCnic, setAdmCnic] = useState('');
  const [admEmail, setAdmEmail] = useState('');
  const [admLoginGmail, setAdmLoginGmail] = useState('');
  const [admFormError, setAdmFormError] = useState<string | null>(null);
  const [admPhone, setAdmPhone] = useState('');
  const [admSchoolId, setAdmSchoolId] = useState(activeSchoolId);

  // Edit Login Gmail inline state for Admin/Principal cards
  const [editingGmailId, setEditingGmailId] = useState<string | null>(null);
  const [editingGmailValue, setEditingGmailValue] = useState('');

  // Create Teacher / Transfer modals
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [tchName, setTchName] = useState('');
  const [tchEmpId, setTchEmpId] = useState('');
  const [tchDesignation, setTchDesignation] = useState('SST Mathematics');
  const [tchBps, setTchBps] = useState('BPS-16');
  const [tchCnic, setTchCnic] = useState('');
  const [tchLoginGmail, setTchLoginGmail] = useState('');
  const [tchSchoolId, setTchSchoolId] = useState(activeSchoolId);
  const [tchClassId, setTchClassId] = useState('8-A');
  const [tchSection, setTchSection] = useState('Section A');
  const [tchSubject, setTchSubject] = useState('Mathematics');

  const [transferTarget, setTransferTarget] = useState<ManagedTeacherAssignment | null>(null);
  const [trToSchoolId, setTrToSchoolId] = useState('sch-gmhs-gulberg');
  const [trClassId, setTrClassId] = useState('9-A');
  const [trSection, setTrSection] = useState('Section A');
  const [trSubject, setTrSubject] = useState('Mathematics');
  const [trOrderNo, setTrOrderNo] = useState('SED-ETR-2026-912');

  const [editAssignmentTarget, setEditAssignmentTarget] =
    useState<ManagedTeacherAssignment | null>(null);
  const [editClassId, setEditClassId] = useState('8-A');
  const [editSection, setEditSection] = useState('Section A');
  const [editSubject, setEditSubject] = useState('Mathematics');

  // Super Admin Reset School & Delete School confirmation modals
  const [resetTargetSchool, setResetTargetSchool] = useState<ManagedSchool | null>(null);
  const [resetMode, setResetMode] = useState<'clean' | 'baseline'>('clean');
  const [deleteTargetSchool, setDeleteTargetSchool] = useState<ManagedSchool | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const isSuperAdmin = role === 'super-admin';
  const activeSchool = schools.find((s) => s.id === activeSchoolId) ?? schools[0];

  // Global Aggregated KPIs (reflecting live data on the primary active campus)
  const globalKpis = useMemo(() => {
    const activeSchools = schools.filter((s) => s.status === 'Active');
    const totalAdmins = adminsPrincipals.filter((a) => a.role === 'District Admin').length;
    const totalPrincipals = adminsPrincipals.filter((a) => a.role === 'Principal / HM').length;

    let totalStudents = 0;
    let totalTeachers = 0;
    let totalFees = 0;
    let totalNsb = 0;
    let totalCerts = 0;
    let attSum = 0;

    for (const s of schools) {
      const isPrimary = s.id === 'sch-ghs-1';
      totalStudents += isPrimary ? Math.max(s.studentCount, students.length) : s.studentCount;
      totalTeachers += s.teacherCount;
      totalFees += isPrimary ? s.feeCollected + liveFeeCollected : s.feeCollected;
      totalNsb += isPrimary ? liveNsbBalance : s.nsbBalance;
      totalCerts += isPrimary ? s.certificatesIssued + certificates.length : s.certificatesIssued;
      if (s.status === 'Active') {
        attSum += isPrimary ? liveAttendancePct : s.attendancePct;
      }
    }

    const avgAttendance =
      activeSchools.length > 0 ? Number((attSum / activeSchools.length).toFixed(1)) : 0;

    return {
      totalSchools: schools.length,
      activeSchoolsCount: activeSchools.length,
      totalAdmins,
      totalPrincipals,
      totalTeachers: Math.max(totalTeachers, managedTeachers.length),
      totalStudents,
      totalFees,
      totalNsb,
      totalCerts,
      avgAttendance,
    };
  }, [
    schools,
    adminsPrincipals,
    managedTeachers.length,
    students.length,
    liveFeeCollected,
    liveNsbBalance,
    certificates.length,
    liveAttendancePct,
  ]);

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    return schools.filter((s) => {
      if (schoolStatusFilter !== 'ALL' && s.status !== schoolStatusFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.emisCode.toLowerCase().includes(q) ||
        s.schoolCode.toLowerCase().includes(q) ||
        s.tehsil.toLowerCase().includes(q)
      );
    });
  }, [schools, schoolSearch, schoolStatusFilter]);

  const globalSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { schools: [], admins: [], teachers: [], students: [] };
    return {
      schools: schools.filter(
        (s) => s.name.toLowerCase().includes(q) || s.emisCode.includes(q)
      ),
      admins: adminsPrincipals.filter(
        (a) => a.name.toLowerCase().includes(q) || a.empId.toLowerCase().includes(q)
      ),
      teachers: managedTeachers.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.empId.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q)
      ),
      students: students.filter(
        (st) =>
          st.name.toLowerCase().includes(q) ||
          st.rollNo.includes(q) ||
          st.bForm.includes(q)
      ),
    };
  }, [globalSearch, schools, adminsPrincipals, managedTeachers, students]);

  const openCreateSchoolModal = () => {
    setEditingSchool(null);
    setSchName('');
    setSchEmis('');
    setSchCode('');
    setSchBoard('1048');
    setSchDistrict('Lahore');
    setSchTehsil('Lahore City');
    setSchShift('Morning (08:00 AM – 01:30 PM)');
    setSchCrest(ASSETS.crest);
    setSchoolModalOpen(true);
  };

  const openEditSchoolModal = (s: ManagedSchool) => {
    setEditingSchool(s);
    setSchName(s.name);
    setSchEmis(s.emisCode);
    setSchCode(s.schoolCode);
    setSchBoard(s.boardCode);
    setSchDistrict(s.district);
    setSchTehsil(s.tehsil);
    setSchShift(s.shift);
    setSchCrest(s.crestImageUrl);
    setSchoolModalOpen(true);
  };

  const handleSaveSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schName.trim() || !schEmis.trim()) return;
    if (editingSchool) {
      onUpdateSchool(editingSchool.id, {
        name: schName.trim(),
        emisCode: schEmis.trim(),
        schoolCode: schCode.trim() || editingSchool.schoolCode,
        boardCode: schBoard.trim() || editingSchool.boardCode,
        district: schDistrict.trim() || 'Lahore',
        tehsil: schTehsil.trim() || 'Lahore City',
        shift: schShift.trim() || editingSchool.shift,
        crestImageUrl: schCrest.trim() || ASSETS.crest,
      });
    } else {
      onCreateSchool({
        name: schName.trim(),
        emisCode: schEmis.trim(),
        schoolCode: schCode.trim() || `LHR-SCH-${Math.floor(10 + Math.random() * 89)}`,
        boardCode: schBoard.trim() || '1150',
        district: schDistrict.trim() || 'Lahore',
        tehsil: schTehsil.trim() || 'Lahore City',
        unionCouncil: 'UC-New Cluster',
        academicYear: 'AY 2025–26',
        established: '2026',
        shift: schShift.trim() || 'Morning (08:00 AM – 01:30 PM)',
        crestImageUrl: schCrest.trim() || ASSETS.crest,
        campusImageUrl: ASSETS.campus,
        status: 'Active',
      });
    }
    setSchoolModalOpen(false);
  };

  const isGmailAlreadyUsed = (normalized: string) => {
    if (!normalized) return false;
    if (normalized === MASTER_SUPER_ADMIN_GMAIL) return true;
    if (adminsPrincipals.some((a) => normalizeGmail(a.loginGmail) === normalized)) return true;
    if (managedTeachers.some((t) => normalizeGmail(t.loginGmail) === normalized)) return true;
    return false;
  };

  const handleSaveAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!admName.trim() || !admEmpId.trim()) return;
    const normalizedLogin = normalizeGmail(admLoginGmail);
    if (!isValidGmailAddress(normalizedLogin)) {
      setAdmFormError('A valid authorized Login Gmail ending in @gmail.com is required.');
      return;
    }
    if (isGmailAlreadyUsed(normalizedLogin)) {
      setAdmFormError(
        `"${normalizedLogin}" is already bound to another account. Each user requires a unique Login Gmail.`
      );
      return;
    }

    setAdmFormError(null);
    onCreateAdminPrincipal({
      name: admName.trim(),
      role: admRole,
      bps: admBps,
      empId: admEmpId.trim(),
      cnic: admCnic.trim() || '35202-0000000-0',
      email: admEmail.trim() || normalizedLogin,
      loginGmail: normalizedLogin,
      phone: admPhone.trim() || '+92 300 0000000',
      assignedSchoolIds: admSchoolId ? [admSchoolId] : [],
      status: 'Active',
    });
    setAdminModalOpen(false);
    setAdmName('');
    setAdmEmpId('');
    setAdmCnic('');
    setAdmEmail('');
    setAdmLoginGmail('');
    setAdmPhone('');
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tchName.trim() || !tchEmpId.trim()) return;
    const normalizedTchGmail = normalizeGmail(tchLoginGmail);
    if (normalizedTchGmail && !isValidGmailAddress(normalizedTchGmail)) {
      onShowToast('Teacher Login Gmail must end in @gmail.com (or leave blank to assign later).');
      return;
    }
    if (normalizedTchGmail && isGmailAlreadyUsed(normalizedTchGmail)) {
      onShowToast(`"${normalizedTchGmail}" is already bound to another TaleemERP account.`);
      return;
    }

    onCreateTeacherAssignment({
      empId: tchEmpId.trim(),
      name: tchName.trim(),
      designation: tchDesignation.trim(),
      bps: tchBps,
      cnic: tchCnic.trim() || '35202-0000000-1',
      loginGmail: normalizedTchGmail,
      schoolId: tchSchoolId,
      classId: tchClassId,
      assignedClassIds: [tchClassId],
      section: tchSection,
      subject: tchSubject.trim() || 'Mathematics',
      status: 'Active',
    });
    setTeacherModalOpen(false);
    setTchName('');
    setTchEmpId('');
    setTchCnic('');
    setTchLoginGmail('');
  };

  const handleExportNetworkCsv = () => {
    downloadCsv('TaleemERP_MultiSchool_Executive_Report.csv', [
      [
        'School Name',
        'EMIS Code',
        'School Code',
        'Status',
        'Principal',
        'Students',
        'Teachers',
        'Attendance %',
        'NSB Balance (PKR)',
        'Fees Collected (PKR)',
        'Certificates Issued',
      ],
      ...schools.map((s) => {
        const principal = adminsPrincipals.find((a) => a.id === s.principalId);
        return [
          s.name,
          s.emisCode,
          s.schoolCode,
          s.status,
          principal?.name ?? 'Unassigned',
          String(s.studentCount),
          String(s.teacherCount),
          `${s.attendancePct}%`,
          String(s.nsbBalance),
          String(s.feeCollected),
          String(s.certificatesIssued),
        ];
      }),
    ]);
    onShowToast('Exported Multi-School Executive Report CSV');
  };

  return (
    <div className="space-y-5">
      {/* Super Admin Governance Banner */}
      <section className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-primary">
            Provincial Governance Console · Multi-School Isolation Active
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            Super Admin Control Dashboard
          </h1>
          <p className="text-[12px] text-on-surface-variant mt-0.5">
            Active Campus Context: <strong className="text-on-surface">{activeSchool.name}</strong>{' '}
            · EMIS {activeSchool.emisCode} · {activeSchool.academicYear}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[11px] font-semibold text-on-surface-variant min-h-[44px] inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-primary">lock</span>
            <span>Exclusive Super Admin Session</span>
          </div>
          <button
            type="button"
            onClick={handleExportNetworkCsv}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[44px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">download</span>
            <span>Network Report CSV</span>
          </button>
        </div>
      </section>

      {/* Sub-Tabs */}
      <nav
        role="tablist"
        aria-label="Super Admin Modules"
        className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40 overflow-x-auto no-scrollbar"
      >
        {[
          { id: 'overview', label: 'Global KPIs & Overview' },
          { id: 'schools', label: `Schools & EMIS (${schools.length})` },
          { id: 'admins', label: `Admins & Principals (${adminsPrincipals.length})` },
          { id: 'teachers', label: `Teachers & Transfers (${managedTeachers.length})` },
          { id: 'rbac', label: 'RBAC, Search & Audit' },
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

      {/* TAB 1: GLOBAL KPIS & MULTI-SCHOOL OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          {/* 10 Global KPIs */}
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 tabular-nums">
            <KpiCard label="Total Schools" value={String(globalKpis.totalSchools)} sub="Lahore Cluster" />
            <KpiCard
              label="Active Schools"
              value={String(globalKpis.activeSchoolsCount)}
              sub="Operational Campuses"
              tone="primary"
            />
            <KpiCard label="District Admins" value={String(globalKpis.totalAdmins)} sub="Cluster Oversight" />
            <KpiCard label="Principals / HMs" value={String(globalKpis.totalPrincipals)} sub="BPS-18 Heads" />
            <KpiCard label="Teaching Faculty" value={String(globalKpis.totalTeachers)} sub="SIS Verified" />
            <KpiCard
              label="Total Students"
              value={globalKpis.totalStudents.toLocaleString()}
              sub="Enrolled Network"
              tone="primary"
            />
            <KpiCard
              label="Fees Collected"
              value={`PKR ${(globalKpis.totalFees / 1000000).toFixed(2)}M`}
              sub="Challan Receipts"
            />
            <KpiCard
              label="NSB Funds Pool"
              value={`PKR ${(globalKpis.totalNsb / 1000000).toFixed(2)}M`}
              sub="Non-Salary Budget"
              tone="primary"
            />
            <KpiCard
              label="Certificates Issued"
              value={globalKpis.totalCerts.toLocaleString()}
              sub="SLC, Conduct, Bonafide"
            />
            <KpiCard
              label="Network Attendance"
              value={`${globalKpis.avgAttendance}%`}
              sub="Active Campuses Avg"
              tone="primary"
            />
          </section>

          {/* School Isolation Context Selector */}
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[17px] font-bold text-on-surface">
                  Multi-School Ledger &amp; Campus Isolation Switcher
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  Switch active school context or review cross-campus attendance, fees, and NSB metrics
                </p>
              </div>
              <input
                type="search"
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
                placeholder="Search school or EMIS..."
                className="w-full sm:w-64 px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[40px]"
              />
            </div>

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
                    <th className="py-3 pl-3 pr-5 text-right">Campus Scope</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25">
                  {filteredSchools.map((s) => {
                    const principal = adminsPrincipals.find((a) => a.id === s.principalId);
                    const isCurrent = s.id === activeSchoolId;
                    return (
                      <tr key={s.id} className={isCurrent ? 'bg-primary-fixed/20' : ''}>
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
                                EMIS {s.emisCode} · {s.schoolCode}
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
                              s.status === 'Active'
                                ? 'text-primary'
                                : s.status === 'Inactive'
                                  ? 'text-secondary'
                                  : 'text-on-surface-variant'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                            {isCurrent ? (
                              <span className="text-[12px] font-bold text-primary mr-1">
                                Active Campus
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={s.status === 'Archived'}
                                onClick={() => onSelectActiveSchool(s.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low text-on-surface text-[12px] font-semibold hover:bg-surface-container disabled:opacity-40"
                              >
                                Switch Campus
                              </button>
                            )}
                            {isSuperAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetTargetSchool(s);
                                    setResetMode(s.id === 'sch-ghs-1' ? 'baseline' : 'clean');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-surface-container-low text-secondary text-[12px] font-semibold hover:bg-surface-container"
                                  title="Reset School operational data"
                                >
                                  Reset
                                </button>
                                <button
                                  type="button"
                                  disabled={schools.length <= 1}
                                  onClick={() => {
                                    setDeleteTargetSchool(s);
                                    setDeleteConfirmText('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-error-container/55 text-error text-[12px] font-semibold hover:bg-error-container disabled:opacity-40"
                                  title={
                                    schools.length <= 1
                                      ? 'At least one school must remain in the network'
                                      : 'Permanently delete school'
                                  }
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: SCHOOL MANAGEMENT */}
      {subTab === 'schools' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40 w-fit">
              {(['ALL', 'Active', 'Inactive', 'Archived'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSchoolStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                    schoolStatusFilter === st
                      ? 'bg-primary-container text-on-primary'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={openCreateSchoolModal}
              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[17px]">add_business</span>
              <span>Register New School</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredSchools.map((s) => {
              const principal = adminsPrincipals.find((a) => a.id === s.principalId);
              return (
                <article
                  key={s.id}
                  className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-xl border border-outline-variant/50 bg-surface-container-low overflow-hidden shrink-0">
                        <SafeImage
                          src={s.crestImageUrl}
                          alt={s.name}
                          fallbackText="EMIS"
                          className="w-full h-full object-contain p-1"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-bold text-primary">
                          EMIS {s.emisCode} · {s.schoolCode} · Board {s.boardCode}
                        </p>
                        <h3 className="font-display text-[16px] font-bold text-on-surface mt-0.5">
                          {s.name}
                        </h3>
                        <p className="text-[12px] text-on-surface-variant">
                          {s.district} · {s.tehsil} · {s.shift}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[12px] font-bold shrink-0 ${
                        s.status === 'Active'
                          ? 'text-primary'
                          : s.status === 'Inactive'
                            ? 'text-secondary'
                            : 'text-on-surface-variant'
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-surface-container-low/70 text-[12px] tabular-nums">
                    <div>
                      <span className="text-on-surface-variant">Principal</span>
                      <p className="font-semibold text-on-surface truncate">
                        {principal?.name ?? 'Unassigned'}
                      </p>
                    </div>
                    <div>
                      <span className="text-on-surface-variant">Students</span>
                      <p className="font-bold text-on-surface">{s.studentCount}</p>
                    </div>
                    <div>
                      <span className="text-on-surface-variant">Academic Year</span>
                      <p className="font-semibold text-primary">{s.academicYear}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => openEditSchoolModal(s)}
                        className="px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface text-[12px] font-semibold hover:bg-surface-container min-h-[38px]"
                      >
                        Edit &amp; Logo
                      </button>
                      {s.status !== 'Active' && (
                        <button
                          type="button"
                          onClick={() => onUpdateSchool(s.id, { status: 'Active' })}
                          className="px-3 py-1.5 rounded-lg bg-primary-fixed/40 text-primary text-[12px] font-semibold min-h-[38px]"
                        >
                          Activate
                        </button>
                      )}
                      {s.status === 'Active' && (
                        <button
                          type="button"
                          onClick={() => onUpdateSchool(s.id, { status: 'Inactive' })}
                          className="px-3 py-1.5 rounded-lg bg-surface-container-low text-secondary text-[12px] font-semibold min-h-[38px]"
                        >
                          Deactivate
                        </button>
                      )}
                      {s.status !== 'Archived' && (
                        <button
                          type="button"
                          onClick={() => onUpdateSchool(s.id, { status: 'Archived' })}
                          className="px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface-variant text-[12px] font-semibold min-h-[38px]"
                        >
                          Archive
                        </button>
                      )}
                      {isSuperAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetSchool(s);
                              setResetMode(s.id === 'sch-ghs-1' ? 'baseline' : 'clean');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-surface-container-low text-secondary text-[12px] font-semibold min-h-[38px] inline-flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[15px]">restart_alt</span>
                            <span>Reset School</span>
                          </button>
                          <button
                            type="button"
                            disabled={schools.length <= 1}
                            onClick={() => {
                              setDeleteTargetSchool(s);
                              setDeleteConfirmText('');
                            }}
                            title={
                              schools.length <= 1
                                ? 'At least one school must remain in the network'
                                : 'Permanently delete school'
                            }
                            className="px-3 py-1.5 rounded-lg bg-error-container/60 text-error text-[12px] font-semibold min-h-[38px] inline-flex items-center gap-1 hover:bg-error-container disabled:opacity-40"
                          >
                            <span className="material-symbols-outlined text-[15px]">delete_forever</span>
                            <span>Delete School</span>
                          </button>
                        </>
                      )}
                    </div>

                    {s.id === activeSchoolId ? (
                      <span className="text-[12px] font-bold text-primary">Active Campus</span>
                    ) : (
                      s.status !== 'Archived' && (
                        <button
                          type="button"
                          onClick={() => onSelectActiveSchool(s.id)}
                          className="text-[12px] font-semibold text-primary hover:underline"
                        >
                          Set Active Campus
                        </button>
                      )
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: ADMIN & PRINCIPAL MANAGEMENT */}
      {subTab === 'admins' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-primary-fixed/30 border border-primary/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Master Super Admin Gmail Lock
              </p>
              <p className="text-[13px] text-on-surface mt-0.5">
                Super Admin login is locked exclusively to{' '}
                <strong className="font-mono text-primary">{MASTER_SUPER_ADMIN_GMAIL}</strong>.
                Principals and District Admins can log in ONLY with their saved Login Gmail below.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[13px] text-on-surface-variant">
              Assign authorized Login Gmails, District Admin jurisdictions, and BPS-18 Principal postings.
            </p>
            <button
              type="button"
              onClick={() => {
                setAdmFormError(null);
                setAdminModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5 shrink-0"
            >
              <span className="material-symbols-outlined text-[17px]">person_add</span>
              <span>Add Admin / Principal</span>
            </button>
          </div>

          <div className="space-y-3">
            {adminsPrincipals.map((adm) => {
              const isEditingGmail = editingGmailId === adm.id;
              const hasValidLoginGmail = isValidGmailAddress(adm.loginGmail);
              return (
                <div
                  key={adm.id}
                  className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-3.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-primary">
                          {adm.empId} · {adm.bps}
                        </span>
                        <span className="text-[12px] font-semibold text-on-surface-variant">
                          · {adm.role}
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            adm.status === 'Active' ? 'text-primary' : 'text-error'
                          }`}
                        >
                          · {adm.status}
                        </span>
                      </div>
                      <h3 className="font-display text-[17px] font-bold text-on-surface mt-0.5">
                        {adm.name}
                      </h3>
                      <p className="text-[12px] text-on-surface-variant">
                        CNIC {adm.cnic} · Official: {adm.email} · {adm.phone}
                      </p>
                      <p className="text-[12px] mt-1">
                        <span className="text-on-surface-variant">Authorized Login Gmail: </span>
                        {hasValidLoginGmail ? (
                          <span className="font-mono font-bold text-primary">{adm.loginGmail}</span>
                        ) : (
                          <span className="font-semibold text-error">
                            Unassigned — Login Blocked until Gmail is saved
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGmailId(isEditingGmail ? null : adm.id);
                          setEditingGmailValue(adm.loginGmail);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-primary-fixed/45 text-primary text-[12px] font-semibold min-h-[40px] inline-flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[15px]">mail</span>
                        <span>{isEditingGmail ? 'Close Gmail Editor' : 'Edit Login Gmail'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleAdminStatus(adm.id)}
                        className="px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold min-h-[40px]"
                      >
                        {adm.status === 'Active' ? 'Suspend Access' : 'Restore Access'}
                      </button>
                    </div>
                  </div>

                  {isEditingGmail && (
                    <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/45 flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <input
                        type="email"
                        value={editingGmailValue}
                        onChange={(e) => setEditingGmailValue(e.target.value)}
                        placeholder="principal.name@gmail.com (leave blank to revoke)"
                        aria-label={`Authorized Login Gmail for ${adm.name}`}
                        className="flex-1 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[13px] font-mono min-h-[40px]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const ok = onUpdateAdminLoginGmail(adm.id, editingGmailValue);
                            if (ok) setEditingGmailId(null);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[40px]"
                        >
                          Save Gmail
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const ok = onUpdateAdminLoginGmail(adm.id, '');
                            if (ok) {
                              setEditingGmailValue('');
                              setEditingGmailId(null);
                            }
                          }}
                          className="px-3 py-2 rounded-xl bg-surface-container text-error text-[12px] font-semibold min-h-[40px]"
                        >
                          Revoke
                        </button>
                      </div>
                    </div>
                  )}

                  {adm.role === 'District Admin' ? (
                    <div className="pt-2 border-t border-outline-variant/30 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                        Assigned School Jurisdictions ({adm.assignedSchoolIds.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {schools
                          .filter((s) => s.status !== 'Archived')
                          .map((s) => {
                            const assigned = adm.assignedSchoolIds.includes(s.id);
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  const next = assigned
                                    ? adm.assignedSchoolIds.filter((id) => id !== s.id)
                                    : [...adm.assignedSchoolIds, s.id];
                                  onUpdateAdminSchools(adm.id, next);
                                }}
                                className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold border min-h-[36px] inline-flex items-center gap-1.5 ${
                                  assigned
                                    ? 'bg-primary-fixed/40 border-primary text-primary'
                                    : 'bg-surface-container-low border-outline-variant/40 text-on-surface-variant'
                                }`}
                              >
                                <span className="material-symbols-outlined text-[15px]">
                                  {assigned ? 'check_box' : 'check_box_outline_blank'}
                                </span>
                                <span>
                                  {s.schoolCode} ({s.emisCode})
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-[12px] font-semibold text-on-surface-variant">
                        Assigned Headship Campus:
                      </span>
                      <select
                        aria-label={`Assign school for ${adm.name}`}
                        value={adm.assignedSchoolIds[0] ?? ''}
                        onChange={(e) => onAssignPrincipalToSchool(adm.id, e.target.value)}
                        className="px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] font-semibold min-h-[42px]"
                      >
                        <option value="">— Unassigned —</option>
                        {schools
                          .filter((s) => s.status !== 'Archived')
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.emisCode})
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: TEACHER & ASSIGNMENT MANAGEMENT + CROSS-SCHOOL TRANSFERS */}
      {subTab === 'teachers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[13px] text-on-surface-variant">
              Manage school, class, section, and subject postings. Cross-school transfers preserve full posting history.
            </p>
            <button
              type="button"
              onClick={() => setTeacherModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5 shrink-0"
            >
              <span className="material-symbols-outlined text-[17px]">person_add</span>
              <span>Create Teacher Posting</span>
            </button>
          </div>

          <div className="space-y-3">
            {managedTeachers.map((t) => {
              const schoolObj = schools.find((s) => s.id === t.schoolId);
              return (
                <article
                  key={t.id}
                  className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] font-bold text-primary">
                        {t.empId} · {t.designation} ({t.bps}) · CNIC {t.cnic}
                      </p>
                      <h3 className="font-display text-[17px] font-bold text-on-surface mt-0.5">
                        {t.name}
                      </h3>
                      <p className="text-[13px] text-on-surface-variant mt-0.5">
                        Posted at <strong className="text-on-surface">{schoolObj?.name}</strong> ·
                        Class {t.classId} ({t.section}) · Subject: <strong>{t.subject}</strong>
                      </p>
                      <p className="text-[12px] mt-0.5">
                        <span className="text-on-surface-variant">Authorized Login Gmail: </span>
                        {t.loginGmail ? (
                          <span className="font-mono font-semibold text-primary">{t.loginGmail}</span>
                        ) : (
                          <span className="font-semibold text-secondary">
                            Unassigned (Managed by Principal)
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditAssignmentTarget(t);
                          setEditClassId(t.classId);
                          setEditSection(t.section);
                          setEditSubject(t.subject);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface text-[12px] font-semibold min-h-[40px]"
                      >
                        Edit Class / Subject
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTransferTarget(t);
                          const altSchool = schools.find(
                            (s) => s.id !== t.schoolId && s.status !== 'Archived'
                          );
                          setTrToSchoolId(altSchool?.id ?? t.schoolId);
                          setTrClassId(t.classId);
                          setTrSection(t.section);
                          setTrSubject(t.subject);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[40px] inline-flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
                        <span>Transfer School</span>
                      </button>
                    </div>
                  </div>

                  {t.history.length > 0 && (
                    <div className="pt-2.5 border-t border-outline-variant/30 space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                        Preserved Posting &amp; Transfer History ({t.history.length})
                      </p>
                      <div className="space-y-1 text-[12px]">
                        {t.history.map((h, i) => (
                          <p key={`${t.id}-hist-${i}`} className="text-on-surface-variant tabular-nums">
                            <span className="font-mono text-primary font-semibold">{h.date}</span> ·{' '}
                            {h.fromSchoolName} → <strong className="text-on-surface">{h.toSchoolName}</strong>{' '}
                            <span className="font-mono text-[11px]">({h.orderNo})</span>
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: CENTRALIZED RBAC MATRIX, CROSS-SCHOOL SEARCH & AUDIT LOGS */}
      {subTab === 'rbac' && (
        <div className="space-y-5">
          {/* Cross-School Global Search */}
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-3">
            <div>
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Cross-School Global Search
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Search across Schools, EMIS codes, Admins, Principals, Teachers, and Active Campus Students
              </p>
            </div>
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Type name, EMIS 35210042, EMP-8842, Ahmed Raza, or Roll #801..."
              className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
            />

            {globalSearch.trim() !== '' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-[12px]">
                <div className="p-3 rounded-xl bg-surface-container-low/70">
                  <p className="font-bold text-primary">
                    Schools ({globalSearchResults.schools.length})
                  </p>
                  {globalSearchResults.schools.map((s) => (
                    <p key={s.id} className="mt-1 truncate">
                      {s.name} ({s.emisCode})
                    </p>
                  ))}
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low/70">
                  <p className="font-bold text-primary">
                    Admins / HMs ({globalSearchResults.admins.length})
                  </p>
                  {globalSearchResults.admins.map((a) => (
                    <p key={a.id} className="mt-1 truncate">
                      {a.name} ({a.empId})
                    </p>
                  ))}
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low/70">
                  <p className="font-bold text-primary">
                    Teachers ({globalSearchResults.teachers.length})
                  </p>
                  {globalSearchResults.teachers.map((t) => (
                    <p key={t.id} className="mt-1 truncate">
                      {t.name} ({t.subject})
                    </p>
                  ))}
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low/70">
                  <p className="font-bold text-primary">
                    Students ({globalSearchResults.students.length})
                  </p>
                  {globalSearchResults.students.map((st) => (
                    <p key={st.id} className="mt-1 truncate">
                      #{st.rollNo} {st.name} ({st.classId})
                    </p>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Centralized RBAC Permissions Matrix */}
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/35">
              <h2 className="font-display text-[17px] font-bold text-on-surface">
                Centralized RBAC Permissions Matrix
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Configure role boundaries across Super Admin, Principal / HM (BPS-18), and Teacher (BPS-16)
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-surface-container-low/70 border-b border-outline-variant/35 text-[11px] font-semibold text-on-surface-variant">
                    <th className="py-3 pl-5 pr-3">Capability</th>
                    <th className="py-3 px-3">Module</th>
                    <th className="py-3 px-3 text-center">Super Admin</th>
                    <th className="py-3 px-3 text-center">Principal / HM</th>
                    <th className="py-3 pl-3 pr-5 text-center">Teacher</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25">
                  {rbacMatrix.map((perm) => (
                    <tr key={perm.id}>
                      <td className="py-3 pl-5 pr-3 font-semibold text-on-surface">
                        {perm.capability}
                      </td>
                      <td className="py-3 px-3 text-on-surface-variant">{perm.module}</td>
                      <td className="py-3 px-3 text-center font-mono text-[12px] font-bold text-primary">
                        LOCKED ON
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onToggleRbacPermission(perm.id, 'headmaster')}
                          className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                            perm.headmaster
                              ? 'bg-primary-fixed/50 text-primary'
                              : 'bg-surface-container-low text-on-surface-variant'
                          }`}
                        >
                          {perm.headmaster ? 'ALLOWED' : 'DENIED'}
                        </button>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-center">
                        <button
                          type="button"
                          onClick={() => onToggleRbacPermission(perm.id, 'teacher')}
                          className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                            perm.teacher
                              ? 'bg-primary-fixed/50 text-primary'
                              : 'bg-surface-container-low text-on-surface-variant'
                          }`}
                        >
                          {perm.teacher ? 'ALLOWED' : 'DENIED'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Centralized Audit Logs */}
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-outline-variant/35 flex items-center justify-between">
              <h2 className="font-display text-[16px] font-bold text-on-surface">
                Centralized SHA-256 Governance Audit Logs ({auditLogs.length})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('leave-audit')}
                className="text-[12px] font-semibold text-primary hover:underline"
              >
                Open Full Audit Ledger
              </button>
            </div>
            <div className="divide-y divide-outline-variant/25 text-[12px]">
              {auditLogs.slice(0, 8).map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-bold text-primary">{log.actionType}</span> ·{' '}
                    <strong className="text-on-surface">{log.targetEntity}</strong>
                    <p className="text-on-surface-variant">
                      {log.actorName} ({log.actorRole}) · {log.transition}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-on-surface-variant tabular-nums shrink-0">
                    {log.timestamp} · {log.hash}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* MODAL: CREATE / EDIT SCHOOL */}
      {schoolModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSchoolModalOpen(false)}
        >
          <form
            onSubmit={handleSaveSchool}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-3.5 max-h-[90dvh] overflow-y-auto"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              {editingSchool ? 'Edit School & EMIS Profile' : 'Register New School'}
            </h3>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">School Name</span>
              <input
                type="text"
                required
                value={schName}
                onChange={(e) => setSchName(e.target.value)}
                placeholder="Govt High School No. 2, Lahore"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">EMIS Code</span>
                <input
                  type="text"
                  required
                  value={schEmis}
                  onChange={(e) => setSchEmis(e.target.value)}
                  placeholder="35210150"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">School Code</span>
                <input
                  type="text"
                  value={schCode}
                  onChange={(e) => setSchCode(e.target.value)}
                  placeholder="LHR-GHS-15"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Board Code</span>
                <input
                  type="text"
                  value={schBoard}
                  onChange={(e) => setSchBoard(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">District</span>
                <input
                  type="text"
                  value={schDistrict}
                  onChange={(e) => setSchDistrict(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Tehsil</span>
                <input
                  type="text"
                  value={schTehsil}
                  onChange={(e) => setSchTehsil(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                School Crest / Logo URL
              </span>
              <input
                type="url"
                value={schCrest}
                onChange={(e) => setSchCrest(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSchoolModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                {editingSchool ? 'Save School Changes' : 'Create School'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CREATE ADMIN / PRINCIPAL */}
      {adminModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setAdminModalOpen(false)}
        >
          <form
            onSubmit={handleSaveAdmin}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-3.5"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              Add District Admin or Principal / HM
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Full Name</span>
                <input
                  type="text"
                  required
                  value={admName}
                  onChange={(e) => setAdmName(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Role Type</span>
                <select
                  value={admRole}
                  onChange={(e) =>
                    setAdmRole(e.target.value as 'District Admin' | 'Principal / HM')
                  }
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  <option value="District Admin">District Admin</option>
                  <option value="Principal / HM">Principal / HM</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">EMP ID</span>
                <input
                  type="text"
                  required
                  value={admEmpId}
                  onChange={(e) => setAdmEmpId(e.target.value)}
                  placeholder="EMP-2090"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">BPS Grade</span>
                <input
                  type="text"
                  value={admBps}
                  onChange={(e) => setAdmBps(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">CNIC</span>
                <input
                  type="text"
                  value={admCnic}
                  onChange={(e) => setAdmCnic(e.target.value)}
                  placeholder="35202-..."
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Authorized Login Gmail * (Required for Google Sign-In)
              </span>
              <input
                type="email"
                required
                value={admLoginGmail}
                onChange={(e) => {
                  setAdmLoginGmail(e.target.value);
                  setAdmFormError(null);
                }}
                placeholder="principal.schoolname@gmail.com"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] font-mono min-h-[44px]"
              />
            </label>
            {admFormError && (
              <p className="text-[12px] font-medium text-error">{admFormError}</p>
            )}
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Primary School Assignment
              </span>
              <select
                value={admSchoolId}
                onChange={(e) => setAdmSchoolId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              >
                {schools
                  .filter((s) => s.status !== 'Archived')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.emisCode})
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Save Officer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CREATE TEACHER POSTING */}
      {teacherModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setTeacherModalOpen(false)}
        >
          <form
            onSubmit={handleSaveTeacher}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-3.5"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              Create Teacher Posting &amp; Assignment
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Name</span>
                <input
                  type="text"
                  required
                  value={tchName}
                  onChange={(e) => setTchName(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">EMP ID</span>
                <input
                  type="text"
                  required
                  value={tchEmpId}
                  onChange={(e) => setTchEmpId(e.target.value)}
                  placeholder="EMP-9102"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Designation</span>
                <input
                  type="text"
                  value={tchDesignation}
                  onChange={(e) => setTchDesignation(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">School</span>
                <select
                  value={tchSchoolId}
                  onChange={(e) => setTchSchoolId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  {schools
                    .filter((s) => s.status !== 'Archived')
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Class</span>
                <input
                  type="text"
                  value={tchClassId}
                  onChange={(e) => setTchClassId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Section</span>
                <input
                  type="text"
                  value={tchSection}
                  onChange={(e) => setTchSection(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Subject</span>
                <input
                  type="text"
                  value={tchSubject}
                  onChange={(e) => setTchSubject(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Authorized Login Gmail (optional — editable by Principal)
              </span>
              <input
                type="email"
                value={tchLoginGmail}
                onChange={(e) => setTchLoginGmail(e.target.value)}
                placeholder="teacher.name@gmail.com"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] font-mono min-h-[44px]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTeacherModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Assign Teacher
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: EDIT CLASS/SECTION/SUBJECT ASSIGNMENT */}
      {editAssignmentTarget && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditAssignmentTarget(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateTeacherAssignment(editAssignmentTarget.id, {
                classId: editClassId,
                section: editSection,
                subject: editSubject,
              });
              setEditAssignmentTarget(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-4"
          >
            <h3 className="font-display text-[18px] font-bold text-on-surface">
              Update Assignment · {editAssignmentTarget.name}
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Class</span>
                <input
                  type="text"
                  value={editClassId}
                  onChange={(e) => setEditClassId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Section</span>
                <input
                  type="text"
                  value={editSection}
                  onChange={(e) => setEditSection(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Subject</span>
                <input
                  type="text"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditAssignmentTarget(null)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Save Assignment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CROSS-SCHOOL TEACHER TRANSFER */}
      {transferTarget && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setTransferTarget(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onTransferTeacher(
                transferTarget.id,
                trToSchoolId,
                trClassId,
                trSection,
                trSubject,
                trOrderNo
              );
              setTransferTarget(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-4"
          >
            <div>
              <h3 className="font-display text-[18px] font-bold text-on-surface">
                Transfer Teacher Across Schools
              </h3>
              <p className="text-[12px] text-on-surface-variant">
                {transferTarget.name} ({transferTarget.empId}) · Full posting history will be preserved.
              </p>
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Destination School
              </span>
              <select
                value={trToSchoolId}
                onChange={(e) => setTrToSchoolId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              >
                {schools
                  .filter((s) => s.status !== 'Archived' && s.id !== transferTarget.schoolId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.emisCode})
                    </option>
                  ))}
              </select>
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">New Class</span>
                <input
                  type="text"
                  value={trClassId}
                  onChange={(e) => setTrClassId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Section</span>
                <input
                  type="text"
                  value={trSection}
                  onChange={(e) => setTrSection(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Subject</span>
                <input
                  type="text"
                  value={trSubject}
                  onChange={(e) => setTrSubject(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Transfer Order #
              </span>
              <input
                type="text"
                required
                value={trOrderNo}
                onChange={(e) => setTrOrderNo(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferTarget(null)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Execute Transfer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: RESET SCHOOL (SUPER ADMIN ONLY) */}
      {isSuperAdmin && resetTargetSchool && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setResetTargetSchool(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onResetSchool(resetTargetSchool.id, resetMode);
              setResetTargetSchool(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 p-5 space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-secondary-container/70 text-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">restart_alt</span>
              </div>
              <div>
                <h3 className="font-display text-[18px] font-bold text-on-surface">
                  Reset School Operational Data
                </h3>
                <p className="text-[12px] text-on-surface-variant mt-0.5">
                  <strong className="text-on-surface">{resetTargetSchool.name}</strong> · EMIS{' '}
                  <span className="font-mono font-semibold">{resetTargetSchool.emisCode}</span> (
                  {resetTargetSchool.schoolCode})
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-low/80 border border-outline-variant/45 text-[12px] space-y-1.5">
              <p className="font-bold text-on-surface">What will be reset:</p>
              <ul className="list-disc pl-4 space-y-1 text-on-surface-variant">
                <li>Daily attendance registers &amp; campus attendance counters</li>
                <li>Examination marks ledgers &amp; Mid-Term Gazette publication lock</li>
                <li>Fee challans, NSB vouchers, stock inventory &amp; store vouchers</li>
                <li>Issued certificates, transfers, leave requests &amp; saved admission forms</li>
              </ul>
              <p className="text-primary font-semibold pt-1">
                School identity, EMIS profile, Principal/Staff Gmail bindings, and SHA-256 Audit Logs remain preserved.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[12px] font-semibold text-on-surface-variant">Select Reset Mode:</p>
              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer ${
                  resetMode === 'clean'
                    ? 'border-primary bg-primary-fixed/25'
                    : 'border-outline-variant/45 bg-surface-container-low/50'
                }`}
              >
                <input
                  type="radio"
                  name="resetMode"
                  checked={resetMode === 'clean'}
                  onChange={() => setResetMode('clean')}
                  className="mt-1"
                />
                <div className="text-[12px]">
                  <p className="font-bold text-on-surface">Clean Slate Reset</p>
                  <p className="text-on-surface-variant">
                    Clears all operational registers and resets Fees, NSB &amp; Certificate counters to PKR 0 / 0.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer ${
                  resetMode === 'baseline'
                    ? 'border-primary bg-primary-fixed/25'
                    : 'border-outline-variant/45 bg-surface-container-low/50'
                }`}
              >
                <input
                  type="radio"
                  name="resetMode"
                  checked={resetMode === 'baseline'}
                  onChange={() => setResetMode('baseline')}
                  className="mt-1"
                />
                <div className="text-[12px]">
                  <p className="font-bold text-on-surface">Restore Initial Baseline</p>
                  <p className="text-on-surface-variant">
                    {resetTargetSchool.id === 'sch-ghs-1'
                      ? 'Restores Govt High School No. 1, Lahore to its clean initial AY 2025–26 baseline ledger and seed data.'
                      : 'Restores this campus to clean baseline defaults (Attendance 100%, PKR 0 balances).'}
                  </p>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResetTargetSchool(null)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold min-h-[44px]"
              >
                Confirm School Reset
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: DELETE SCHOOL PERMANENTLY (SUPER ADMIN ONLY) */}
      {isSuperAdmin && deleteTargetSchool && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setDeleteTargetSchool(null);
            setDeleteConfirmText('');
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const typed = deleteConfirmText.trim().toLowerCase();
              const matchesEmis = typed === deleteTargetSchool.emisCode.trim().toLowerCase();
              const matchesName = typed === deleteTargetSchool.name.trim().toLowerCase();
              if (!matchesEmis && !matchesName) return;
              onDeleteSchool(deleteTargetSchool.id);
              setDeleteTargetSchool(null);
              setDeleteConfirmText('');
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-error/40 p-5 space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-error-container text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">delete_forever</span>
              </div>
              <div>
                <h3 className="font-display text-[18px] font-bold text-error">
                  Delete School Permanently
                </h3>
                <p className="text-[12px] text-on-surface-variant mt-0.5">
                  <strong className="text-on-surface">{deleteTargetSchool.name}</strong> · EMIS{' '}
                  <span className="font-mono font-bold text-on-surface">
                    {deleteTargetSchool.emisCode}
                  </span>{' '}
                  ({deleteTargetSchool.schoolCode})
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-error-container/35 border border-error/30 text-[12px] space-y-1.5">
              <p className="font-bold text-error">Irreversible Action Warning:</p>
              <ul className="list-disc pl-4 space-y-1 text-on-surface-variant">
                <li>Removes this school from all multi-school lists and Firestore campus registry.</li>
                <li>Unassigns District Admins &amp; Principal from this campus and removes its teacher postings &amp; scoped records.</li>
                <li>Records a permanent <span className="font-mono font-bold">SCHOOL_DELETED</span> entry in Audit Logs.</li>
              </ul>
            </div>

            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Type exact EMIS Code (<strong className="font-mono text-on-surface">{deleteTargetSchool.emisCode}</strong>) or School Name to confirm deletion:
              </span>
              <input
                type="text"
                required
                autoFocus
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={deleteTargetSchool.emisCode}
                className="mt-1.5 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-error/40 text-[13px] font-mono min-h-[44px]"
              />
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDeleteTargetSchool(null);
                  setDeleteConfirmText('');
                }}
                className="px-4 py-2.5 rounded-xl bg-surface-container-low text-[13px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  deleteConfirmText.trim().toLowerCase() !==
                    deleteTargetSchool.emisCode.trim().toLowerCase() &&
                  deleteConfirmText.trim().toLowerCase() !==
                    deleteTargetSchool.name.trim().toLowerCase()
                }
                className="px-4 py-2.5 rounded-xl bg-error text-on-error text-[13px] font-semibold min-h-[44px] disabled:opacity-40"
              >
                Delete School Permanently
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function KpiCard({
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
      <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
        {label}
      </p>
      <p
        className={`font-display text-[21px] font-bold mt-1 ${
          tone === 'primary' ? 'text-primary' : 'text-on-surface'
        }`}
      >
        {value}
      </p>
      <p className="text-[11px] text-on-surface-variant mt-0.5">{sub}</p>
    </div>
  );
}

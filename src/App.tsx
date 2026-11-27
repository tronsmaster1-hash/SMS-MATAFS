import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { Header } from './components/Header';
import { ModulesSheet } from './components/ModulesSheet';
import { NotificationsSheet } from './components/NotificationsSheet';
import {
  isValidGmailAddress,
  MASTER_SUPER_ADMIN_GMAIL,
  normalizeGmail,
} from './config/authConfig';
import { auth, firebaseStatus } from './config/firebase';
import {
  buildAuthorizedGmailsForSchool,
  deleteFirestoreDoc,
  deleteSchoolScopedFirestoreData,
  formatAdminPrincipalDoc,
  formatAdmissionFormDoc,
  formatAppSettingDoc,
  formatAttendanceDoc,
  formatAuditLogDoc,
  formatCertificateDoc,
  formatExamLedgerDoc,
  formatFeeDoc,
  formatInventoryDoc,
  formatLeaveRequestDoc,
  formatNsbVoucherDoc,
  formatRbacDoc,
  formatSchoolDoc,
  formatStudentDoc,
  formatTeacherDoc,
  formatTimetableDoc,
  formatTransferDoc,
  isBootstrappedSuperAdminEmail,
  resetSchoolScopedFirestoreData,
  seedInitialFirestoreDataIfEmpty,
  subscribeTaleemCollections,
  syncSchoolAccessList,
  upsertFirestoreDoc,
} from './services/firestoreSync';
import {
  CLASS_SECTIONS,
  DISTRICT_ADMIN_PROFILE,
  EXAM_CYCLES,
  HEADMASTER_PROFILE,
  INITIAL_ADMINS_PRINCIPALS,
  INITIAL_ADMISSION_FORMS,
  INITIAL_ATTENDANCE,
  INITIAL_AUDIT_LOGS,
  INITIAL_CERTIFICATES,
  INITIAL_EXAM_LEDGERS,
  INITIAL_FEES,
  INITIAL_INVENTORY,
  INITIAL_LEAVE_REQUESTS,
  INITIAL_MANAGED_SCHOOLS,
  INITIAL_MANAGED_TEACHERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_NSB_VOUCHERS,
  INITIAL_PREFERENCES,
  INITIAL_RBAC_MATRIX,
  INITIAL_TEACHER,
  INITIAL_TIMETABLE,
  INITIAL_TRANSFERS,
  SCHOOL_CONTEXT,
  STUDENTS,
  SUPER_ADMIN_PROFILE,
  TODAY_DATE,
} from './data/seedData';
import { AdminDashboardScreen } from './screens/AdminDashboardScreen';
import { AdmissionFormScreen } from './screens/AdmissionFormScreen';
import { AttendanceRegisterScreen } from './screens/AttendanceRegisterScreen';
import { AttendanceScreen } from './screens/AttendanceScreen';
import { ClassesScreen } from './screens/ClassesScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { FinanceTransfersScreen } from './screens/FinanceTransfersScreen';
import { GazetteCertificatesScreen } from './screens/GazetteCertificatesScreen';
import { IdCardsScreen } from './screens/IdCardsScreen';
import { InventoryScreen } from './screens/InventoryScreen';
import { LeaveAuditScreen } from './screens/LeaveAuditScreen';
import { LoginScreen } from './screens/LoginScreen';
import { MarksScreen } from './screens/MarksScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SchoolComplianceScreen } from './screens/SchoolComplianceScreen';
import { SuperAdminScreen } from './screens/SuperAdminScreen';
import { TimetableScreen } from './screens/TimetableScreen';
import {
  AcademicSessionState,
  AdminPrincipalRecord,
  AdmissionFormRecord,
  AttendanceDayRecord,
  AttendanceStatus,
  AuditLogEntry,
  AuthSession,
  CertificateRecord,
  ExamLedger,
  FeeRecord,
  GmailAuthAccount,
  InventoryItem,
  LeaveRequest,
  ManagedSchool,
  ManagedTeacherAssignment,
  NotificationItem,
  NsbVoucher,
  RbacPermissionMatrixItem,
  StockTransactionMode,
  Student,
  TabId,
  TeacherPreferences,
  TeacherProfile,
  TimetableSlot,
  TransferRecord,
  UserRole,
} from './types';

const STORAGE_KEYS = {
  authSession: 'taleemerp_auth_session_v1',
  activeSchoolId: 'taleemerp_active_school_v1',
  schools: 'taleemerp_schools_v1',
  adminsPrincipals: 'taleemerp_admins_principals_v1',
  managedTeachers: 'taleemerp_managed_teachers_v1',
  rbacMatrix: 'taleemerp_rbac_matrix_v1',
  students: 'taleemerp_students_v3',
  attendance: 'taleemerp_attendance_v3',
  ledgers: 'taleemerp_ledgers_v3',
  notifications: 'taleemerp_notifications_v2',
  preferences: 'taleemerp_preferences_v2',
  timetable: 'taleemerp_timetable_v2',
  vouchers: 'taleemerp_vouchers_v2',
  fees: 'taleemerp_fees_v2',
  transfers: 'taleemerp_transfers_v2',
  certificates: 'taleemerp_certificates_v3',
  leaves: 'taleemerp_leaves_v2',
  audit: 'taleemerp_audit_v3',
  inventory: 'taleemerp_inventory_v3',
  gazettePublished: 'taleemerp_gazette_published_v2',
  academicSession: 'taleemerp_academic_session_v1',
  admissions: 'taleemerp_admissions_v1',
};

const ALLOWED_TABS_BY_ROLE: Record<UserRole, TabId[]> = {
  'super-admin': ['super-admin', 'profile'],
  admin: ['admin', 'profile'],
  headmaster: [
    'dashboard',
    'classes',
    'admission-form',
    'attendance',
    'attendance-register',
    'marks',
    'timetable',
    'gazette',
    'finance',
    'id-cards',
    'compliance',
    'leave-audit',
    'inventory',
    'profile',
  ],
  teacher: [
    'dashboard',
    'classes',
    'attendance',
    'attendance-register',
    'marks',
    'timetable',
    'leave-audit',
    'profile',
  ],
};

function roleHomeTab(role: UserRole): TabId {
  if (role === 'super-admin') return 'super-admin';
  if (role === 'admin') return 'admin';
  return 'dashboard';
}

const INITIAL_ACADEMIC_SESSION: AcademicSessionState = {
  activeYear: SCHOOL_CONTEXT.academicYear,
  status: 'Open',
  elapsedDays: 112,
  totalDays: 165,
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function makeHash(): string {
  const hex = '0123456789abcdef';
  let prefix = '';
  let suffix = '';
  for (let i = 0; i < 12; i++) prefix += hex[Math.floor(Math.random() * 16)];
  for (let i = 0; i < 4; i++) suffix += hex[Math.floor(Math.random() * 16)];
  return `${prefix}...${suffix}`;
}

function hydrateAdminsPrincipals(raw: AdminPrincipalRecord[]): AdminPrincipalRecord[] {
  return raw.map((rec) => {
    if (typeof rec.loginGmail === 'string') return rec;
    const seedMatch = INITIAL_ADMINS_PRINCIPALS.find((s) => s.id === rec.id);
    return { ...rec, loginGmail: seedMatch?.loginGmail ?? '' };
  });
}

function hydrateManagedTeachers(
  raw: ManagedTeacherAssignment[]
): ManagedTeacherAssignment[] {
  return raw.map((rec) => {
    const seedMatch = INITIAL_MANAGED_TEACHERS.find((s) => s.id === rec.id);
    return {
      ...rec,
      loginGmail: typeof rec.loginGmail === 'string' ? rec.loginGmail : seedMatch?.loginGmail ?? '',
      assignedClassIds: rec.assignedClassIds ?? seedMatch?.assignedClassIds ?? [rec.classId],
    };
  });
}

export default function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    loadFromStorage<AuthSession | null>(STORAGE_KEYS.authSession, null)
  );
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    const saved = loadFromStorage<AuthSession | null>(STORAGE_KEYS.authSession, null);
    return saved ? roleHomeTab(saved.role) : 'dashboard';
  });
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState<boolean>(!auth);
  const seededForUidRef = useRef<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>(CLASS_SECTIONS[0].id);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [modulesOpen, setModulesOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [activeSchoolId, setActiveSchoolId] = useState<string>(() =>
    loadFromStorage<string>(STORAGE_KEYS.activeSchoolId, 'sch-ghs-1')
  );
  const [schools, setSchools] = useState<ManagedSchool[]>(() =>
    loadFromStorage<ManagedSchool[]>(STORAGE_KEYS.schools, INITIAL_MANAGED_SCHOOLS)
  );
  const [adminsPrincipals, setAdminsPrincipals] = useState<AdminPrincipalRecord[]>(() =>
    hydrateAdminsPrincipals(
      loadFromStorage<AdminPrincipalRecord[]>(
        STORAGE_KEYS.adminsPrincipals,
        INITIAL_ADMINS_PRINCIPALS
      )
    )
  );
  const [managedTeachers, setManagedTeachers] = useState<ManagedTeacherAssignment[]>(() =>
    hydrateManagedTeachers(
      loadFromStorage<ManagedTeacherAssignment[]>(
        STORAGE_KEYS.managedTeachers,
        INITIAL_MANAGED_TEACHERS
      )
    )
  );
  const [rbacMatrix, setRbacMatrix] = useState<RbacPermissionMatrixItem[]>(() =>
    loadFromStorage<RbacPermissionMatrixItem[]>(STORAGE_KEYS.rbacMatrix, INITIAL_RBAC_MATRIX)
  );
  const [students, setStudents] = useState<Student[]>(() =>
    loadFromStorage(STORAGE_KEYS.students, STUDENTS)
  );
  const [attendanceRecords, setAttendanceRecords] = useState<
    Record<string, AttendanceDayRecord>
  >(() => loadFromStorage(STORAGE_KEYS.attendance, INITIAL_ATTENDANCE));
  const [examLedgers, setExamLedgers] = useState<Record<string, ExamLedger>>(() =>
    loadFromStorage(STORAGE_KEYS.ledgers, INITIAL_EXAM_LEDGERS)
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.notifications, INITIAL_NOTIFICATIONS)
  );
  const [preferences, setPreferences] = useState<TeacherPreferences>(() =>
    loadFromStorage(STORAGE_KEYS.preferences, INITIAL_PREFERENCES)
  );
  const [timetableSlots, setTimetableSlots] = useState<TimetableSlot[]>(() =>
    loadFromStorage(STORAGE_KEYS.timetable, INITIAL_TIMETABLE)
  );
  const [nsbVouchers, setNsbVouchers] = useState<NsbVoucher[]>(() =>
    loadFromStorage(STORAGE_KEYS.vouchers, INITIAL_NSB_VOUCHERS)
  );
  const [fees, setFees] = useState<FeeRecord[]>(() =>
    loadFromStorage(STORAGE_KEYS.fees, INITIAL_FEES)
  );
  const [transfers, setTransfers] = useState<TransferRecord[]>(() =>
    loadFromStorage(STORAGE_KEYS.transfers, INITIAL_TRANSFERS)
  );
  const [certificates, setCertificates] = useState<CertificateRecord[]>(() =>
    loadFromStorage(STORAGE_KEYS.certificates, INITIAL_CERTIFICATES)
  );
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(() =>
    loadFromStorage(STORAGE_KEYS.leaves, INITIAL_LEAVE_REQUESTS)
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    loadFromStorage(STORAGE_KEYS.audit, INITIAL_AUDIT_LOGS)
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.inventory, INITIAL_INVENTORY)
  );
  const [gazettePublished, setGazettePublished] = useState<boolean>(() =>
    loadFromStorage(STORAGE_KEYS.gazettePublished, false)
  );
  const [academicSession, setAcademicSession] = useState<AcademicSessionState>(() =>
    loadFromStorage(STORAGE_KEYS.academicSession, INITIAL_ACADEMIC_SESSION)
  );
  const [savedAdmissions, setSavedAdmissions] = useState<AdmissionFormRecord[]>(() =>
    loadFromStorage<AdmissionFormRecord[]>(STORAGE_KEYS.admissions, INITIAL_ADMISSION_FORMS)
  );

  useEffect(() => saveToStorage(STORAGE_KEYS.authSession, authSession), [authSession]);
  useEffect(() => saveToStorage(STORAGE_KEYS.activeSchoolId, activeSchoolId), [activeSchoolId]);
  useEffect(() => saveToStorage(STORAGE_KEYS.schools, schools), [schools]);
  useEffect(() => saveToStorage(STORAGE_KEYS.adminsPrincipals, adminsPrincipals), [adminsPrincipals]);
  useEffect(() => saveToStorage(STORAGE_KEYS.managedTeachers, managedTeachers), [managedTeachers]);
  useEffect(() => saveToStorage(STORAGE_KEYS.rbacMatrix, rbacMatrix), [rbacMatrix]);
  useEffect(() => saveToStorage(STORAGE_KEYS.students, students), [students]);
  useEffect(() => saveToStorage(STORAGE_KEYS.attendance, attendanceRecords), [attendanceRecords]);
  useEffect(() => saveToStorage(STORAGE_KEYS.ledgers, examLedgers), [examLedgers]);
  useEffect(() => saveToStorage(STORAGE_KEYS.notifications, notifications), [notifications]);
  useEffect(() => saveToStorage(STORAGE_KEYS.preferences, preferences), [preferences]);
  useEffect(() => saveToStorage(STORAGE_KEYS.timetable, timetableSlots), [timetableSlots]);
  useEffect(() => saveToStorage(STORAGE_KEYS.vouchers, nsbVouchers), [nsbVouchers]);
  useEffect(() => saveToStorage(STORAGE_KEYS.fees, fees), [fees]);
  useEffect(() => saveToStorage(STORAGE_KEYS.transfers, transfers), [transfers]);
  useEffect(() => saveToStorage(STORAGE_KEYS.certificates, certificates), [certificates]);
  useEffect(() => saveToStorage(STORAGE_KEYS.leaves, leaveRequests), [leaveRequests]);
  useEffect(() => saveToStorage(STORAGE_KEYS.audit, auditLogs), [auditLogs]);
  useEffect(() => saveToStorage(STORAGE_KEYS.inventory, inventory), [inventory]);
  useEffect(() => saveToStorage(STORAGE_KEYS.gazettePublished, gazettePublished), [gazettePublished]);
  useEffect(() => saveToStorage(STORAGE_KEYS.academicSession, academicSession), [academicSession]);
  useEffect(() => saveToStorage(STORAGE_KEYS.admissions, savedAdmissions), [savedAdmissions]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!auth) {
      setFirebaseAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setFirebaseAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Enforce strict Gmail binding on active/cached sessions too (prevents stale bypasses)
  useEffect(() => {
    if (!authSession) return;
    const sessionGmail = normalizeGmail(authSession.gmail);
    if (authSession.role === 'super-admin') {
      if (sessionGmail !== MASTER_SUPER_ADMIN_GMAIL) {
        setAuthSession(null);
      }
      return;
    }
    if (authSession.role === 'admin' || authSession.role === 'headmaster') {
      const expectedRole = authSession.role === 'admin' ? 'District Admin' : 'Principal / HM';
      const validRec = adminsPrincipals.find(
        (a) =>
          a.role === expectedRole &&
          a.status === 'Active' &&
          isValidGmailAddress(a.loginGmail) &&
          normalizeGmail(a.loginGmail) === sessionGmail
      );
      if (!validRec) {
        setAuthSession(null);
      }
      return;
    }
    if (authSession.role === 'teacher') {
      const validTch = managedTeachers.find(
        (t) =>
          isValidGmailAddress(t.loginGmail) &&
          normalizeGmail(t.loginGmail) === sessionGmail
      );
      if (!validTch) {
        setAuthSession(null);
      }
    }
  }, [authSession, adminsPrincipals, managedTeachers]);

  const role: UserRole = authSession?.role ?? 'headmaster';

  const effectiveTab: TabId = ALLOWED_TABS_BY_ROLE[role].includes(activeTab)
    ? activeTab
    : roleHomeTab(role);

  const activeSchool: ManagedSchool = useMemo(() => {
    if (authSession && authSession.role !== 'super-admin' && authSession.assignedSchoolIds.length > 0) {
      const allowedMatch =
        schools.find(
          (s) => s.id === activeSchoolId && authSession.assignedSchoolIds.includes(s.id)
        ) ?? schools.find((s) => authSession.assignedSchoolIds.includes(s.id));
      if (allowedMatch) return allowedMatch;
    }
    return schools.find((s) => s.id === activeSchoolId) ?? schools[0] ?? INITIAL_MANAGED_SCHOOLS[0];
  }, [schools, activeSchoolId, authSession]);

  const activePersona: TeacherProfile = useMemo(() => {
    const base =
      role === 'super-admin'
        ? SUPER_ADMIN_PROFILE
        : role === 'admin'
          ? DISTRICT_ADMIN_PROFILE
          : role === 'headmaster'
            ? HEADMASTER_PROFILE
            : INITIAL_TEACHER;
    if (!authSession) return base;
    return {
      ...base,
      name: authSession.name,
      designation: authSession.designation,
      bps: authSession.bps,
      employeeId: authSession.empId,
      email: authSession.gmail,
      photoUrl: authSession.photoUrl || base.photoUrl,
      schoolName:
        role === 'super-admin'
          ? base.schoolName
          : role === 'admin'
            ? `${authSession.assignedSchoolIds.length} Assigned Campuses (${activeSchool.name})`
            : activeSchool.name,
      emisCode: role === 'super-admin' ? base.emisCode : activeSchool.emisCode,
    };
  }, [role, authSession, activeSchool]);

  const scopedClassesForRole = useMemo(() => {
    if (role === 'teacher' && authSession?.assignedClassIds?.length) {
      const matched = CLASS_SECTIONS.filter((c) => authSession.assignedClassIds?.includes(c.id));
      return matched.length > 0 ? matched : CLASS_SECTIONS;
    }
    return CLASS_SECTIONS;
  }, [role, authSession]);

  const canSyncFirestore = Boolean(
    firebaseStatus.isConfigured &&
      firebaseAuthReady &&
      firebaseUser?.email &&
      firebaseUser.emailVerified &&
      authSession
  );

  const activeAuthorizedGmails = useMemo(
    () => buildAuthorizedGmailsForSchool(activeSchool.id, adminsPrincipals, managedTeachers),
    [activeSchool.id, adminsPrincipals, managedTeachers]
  );

  // Attach real-time Firestore listeners & seed when authenticated via Firebase Auth
  useEffect(() => {
    if (!canSyncFirestore || !firebaseUser?.email || !authSession) return;
    const userEmail = firebaseUser.email;
    const isSuperUser = isBootstrappedSuperAdminEmail(userEmail);

    if (isSuperUser && seededForUidRef.current !== firebaseUser.uid) {
      seededForUidRef.current = firebaseUser.uid;
      void seedInitialFirestoreDataIfEmpty(userEmail, {
        schools,
        adminsPrincipals,
        managedTeachers,
        rbacMatrix,
        students,
        savedAdmissions,
        attendanceRecords,
        examLedgers,
        timetableSlots,
        inventory,
        certificates,
        fees,
        nsbVouchers,
        transfers,
        leaveRequests,
        auditLogs,
        academicSession,
        gazettePublished,
      }).catch((err) => {
        console.error('Firestore initial seed error:', err);
      });
    }

    const unsub = subscribeTaleemCollections(userEmail, authSession.role, {
      onSchools: (items) => {
        if (isSuperUser) {
          setSchools(items);
        } else {
          setSchools((prev) => {
            const byId = new Map(prev.map((s) => [s.id, s]));
            for (const item of items) byId.set(item.id, item);
            return Array.from(byId.values());
          });
        }
      },
      onAdminsPrincipals: (items) => {
        if (isSuperUser) {
          setAdminsPrincipals(items);
        } else {
          setAdminsPrincipals((prev) => {
            const byId = new Map(prev.map((a) => [a.id, a]));
            for (const item of items) byId.set(item.id, item);
            return Array.from(byId.values());
          });
        }
      },
      onTeachers: (items) => {
        if (isSuperUser) {
          setManagedTeachers(items);
        } else {
          setManagedTeachers((prev) => {
            const byId = new Map(prev.map((t) => [t.id, t]));
            for (const item of items) byId.set(item.id, item);
            return Array.from(byId.values());
          });
        }
      },
      onRbac: (items) => setRbacMatrix(items),
      onStudents: (items) => setStudents(items),
      onAdmissions: (items) => setSavedAdmissions(items),
      onAttendance: (map) => setAttendanceRecords((prev) => ({ ...prev, ...map })),
      onExamLedgers: (map) => setExamLedgers((prev) => ({ ...prev, ...map })),
      onTimetable: (items) => setTimetableSlots(items),
      onInventory: (items) => setInventory(items),
      onCertificates: (items) => setCertificates(items),
      onFees: (items) => setFees(items),
      onNsbVouchers: (items) => setNsbVouchers(items),
      onTransfers: (items) => setTransfers(items),
      onLeaves: (items) => setLeaveRequests(items),
      onAuditLogs: (items) => setAuditLogs(items),
      onAppSettings: (session, published) => {
        setAcademicSession(session);
        setGazettePublished(published);
      },
    });

    return () => unsub();
    // Intentionally re-subscribe only when Firebase user or active role changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canSyncFirestore, firebaseUser?.uid, authSession?.role]);

  const syncDoc = (
    col: string,
    formatted: { docId: string; data: Record<string, unknown> },
    appendOnly = false
  ) => {
    if (!canSyncFirestore) return;
    void upsertFirestoreDoc(col, formatted.docId, formatted.data, appendOnly).catch((err) => {
      console.error(`Firestore sync error (${col}/${formatted.docId}):`, err);
    });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  const appendAudit = (
    actionType: AuditLogEntry['actionType'],
    targetEntity: string,
    transition: string,
    schoolOverride?: {
      schoolId: string;
      emisCode: string;
      authorizedGmails: string[];
    }
  ) => {
    const now = new Date();
    const stamp = `2026-11-26 ${now.toTimeString().slice(0, 8)}`;
    const entry: AuditLogEntry = {
      id: `AUD-${Math.floor(9015 + Math.random() * 900)}`,
      timestamp: stamp,
      actorName: activePersona.name,
      actorRole: `${activePersona.designation} (${activePersona.bps})`,
      emisCode: schoolOverride?.emisCode ?? activeSchool.emisCode,
      actionType,
      targetEntity,
      transition,
      workstation:
        role === 'super-admin'
          ? '10.0.1.2 · Provincial-HQ'
          : role === 'admin'
            ? '10.0.4.18 · Cluster-DEO'
            : role === 'headmaster'
              ? '192.168.10.4 · HM-PC'
              : '192.168.10.19 · Staff-04',
      hash: makeHash(),
    };
    setAuditLogs((prev) => [entry, ...prev]);
    syncDoc(
      'auditLogs',
      formatAuditLogDoc(
        entry,
        schoolOverride?.schoolId ?? activeSchool.id,
        schoolOverride?.authorizedGmails ?? activeAuthorizedGmails
      ),
      true
    );
  };

  const handleNavigate = (tab: TabId, classId?: string) => {
    if (!ALLOWED_TABS_BY_ROLE[role].includes(tab)) {
      showToast('Access locked to your signed-in role. Switch Gmail account to open other roles.');
      setActiveTab(roleHomeTab(role));
      return;
    }
    if (classId) setSelectedClassId(classId);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignIn = (account: GmailAuthAccount) => {
    const nextSession: AuthSession = {
      accountId: account.id,
      role: account.role,
      gmail: account.gmail,
      name: account.name,
      designation: account.designation,
      bps: account.bps,
      empId: account.empId,
      photoUrl: account.photoUrl,
      assignedSchoolIds: account.assignedSchoolIds,
      assignedClassIds: account.assignedClassIds,
      subjectScope: account.subjectScope,
      linkedRecordId: account.linkedRecordId,
      signedInAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setAuthSession(nextSession);
    if (account.role !== 'super-admin' && account.assignedSchoolIds.length > 0) {
      setActiveSchoolId(account.assignedSchoolIds[0]);
    } else if (account.role === 'super-admin') {
      setActiveSchoolId('sch-ghs-1');
    }
    if (account.role === 'teacher' && account.assignedClassIds?.length) {
      setSelectedClassId(account.assignedClassIds[0]);
    } else {
      setSelectedClassId(CLASS_SECTIONS[0].id);
    }
    setActiveTab(roleHomeTab(account.role));
    setModulesOpen(false);
    setNotificationsOpen(false);
    showToast(`Signed in via ${account.gmail} · Locked to ${account.designation}`);
  };

  const handleSignOut = () => {
    const prevGmail = authSession?.gmail;
    setAuthSession(null);
    setModulesOpen(false);
    setNotificationsOpen(false);
    setActiveTab('dashboard');
    if (auth?.currentUser) {
      void signOut(auth).catch(() => {});
    }
    if (prevGmail) {
      showToast(`Signed out ${prevGmail}. Select a role Gmail to continue.`);
    }
  };

  // Attendance handlers
  const handleUpdateAttendanceStatus = (
    date: string,
    classId: string,
    studentId: string,
    status: AttendanceStatus
  ) => {
    const key = `${date}::${classId}`;
    const existing = attendanceRecords[key] ?? { date, classId, submittedAt: null, statuses: {} };
    const nextRecord: AttendanceDayRecord = {
      ...existing,
      statuses: { ...existing.statuses, [studentId]: status },
    };
    setAttendanceRecords((prev) => ({ ...prev, [key]: nextRecord }));
    syncDoc(
      'attendanceRecords',
      formatAttendanceDoc(key, nextRecord, activeSchool.id, activeAuthorizedGmails)
    );
  };

  const handleMarkAllPresent = (date: string, classId: string) => {
    const key = `${date}::${classId}`;
    const classStudents = students.filter((s) => s.classId === classId);
    const nextStatuses: Record<string, AttendanceStatus> = {};
    for (const s of classStudents) nextStatuses[s.id] = 'present';
    const existing = attendanceRecords[key] ?? { date, classId, submittedAt: null, statuses: {} };
    const nextRecord: AttendanceDayRecord = { ...existing, statuses: nextStatuses };
    setAttendanceRecords((prev) => ({ ...prev, [key]: nextRecord }));
    syncDoc(
      'attendanceRecords',
      formatAttendanceDoc(key, nextRecord, activeSchool.id, activeAuthorizedGmails)
    );
    showToast(`All ${classStudents.length} students in ${classId} marked present`);
  };

  const handleSubmitAttendance = (date: string, classId: string) => {
    const key = `${date}::${classId}`;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const existing = attendanceRecords[key] ?? { date, classId, submittedAt: null, statuses: {} };
    const nextRecord: AttendanceDayRecord = { ...existing, submittedAt: nowTime };
    setAttendanceRecords((prev) => ({ ...prev, [key]: nextRecord }));
    syncDoc(
      'attendanceRecords',
      formatAttendanceDoc(key, nextRecord, activeSchool.id, activeAuthorizedGmails)
    );
    showToast(`Attendance submitted for ${classId} at ${nowTime}`);
  };

  // Marks handlers
  const handleUpdateMark = (
    examId: string,
    classId: string,
    studentId: string,
    obtained: number | null,
    isAbsent: boolean
  ) => {
    const key = `${examId}::${classId}`;
    const existing = examLedgers[key] ?? { examId, classId, submittedAt: null, marks: {} };
    const nextLedger: ExamLedger = {
      ...existing,
      marks: { ...existing.marks, [studentId]: { obtained, isAbsent } },
    };
    setExamLedgers((prev) => ({ ...prev, [key]: nextLedger }));
    syncDoc(
      'examLedgers',
      formatExamLedgerDoc(key, nextLedger, activeSchool.id, activeAuthorizedGmails)
    );
  };

  const handleSaveDraft = (examId: string, classId: string) => {
    const key = `${examId}::${classId}`;
    const nextLedger = examLedgers[key] ?? { examId, classId, submittedAt: null, marks: {} };
    setExamLedgers((prev) => ({
      ...prev,
      [key]: nextLedger,
    }));
    syncDoc(
      'examLedgers',
      formatExamLedgerDoc(key, nextLedger, activeSchool.id, activeAuthorizedGmails)
    );
    showToast(`Marks draft saved for ${classId}`);
  };

  const handleSubmitLedger = (examId: string, classId: string) => {
    const key = `${examId}::${classId}`;
    const stamp = `Nov 26, 2026 · ${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    const existing = examLedgers[key] ?? { examId, classId, submittedAt: null, marks: {} };
    const nextLedger: ExamLedger = { ...existing, submittedAt: stamp };
    setExamLedgers((prev) => ({ ...prev, [key]: nextLedger }));
    syncDoc(
      'examLedgers',
      formatExamLedgerDoc(key, nextLedger, activeSchool.id, activeAuthorizedGmails)
    );
    appendAudit('MARKS_MODIFIED', `Class ${classId} (${examId})`, 'Draft -> Submitted & EMIS Locked');
    showToast(`Marks ledger for ${classId} verified and submitted to EMIS`);
  };

  const handleReopenLedger = (examId: string, classId: string) => {
    const key = `${examId}::${classId}`;
    const existing = examLedgers[key];
    if (!existing) return;
    const nextLedger: ExamLedger = { ...existing, submittedAt: null };
    setExamLedgers((prev) => ({ ...prev, [key]: nextLedger }));
    syncDoc(
      'examLedgers',
      formatExamLedgerDoc(key, nextLedger, activeSchool.id, activeAuthorizedGmails)
    );
    showToast(`Marks ledger for ${classId} reopened for editing`);
  };

  // Student admission & photo compliance
  const handleAddStudent = (newStudent: Omit<Student, 'id'>) => {
    const id = `${newStudent.classId.replace('-', '')}-${newStudent.rollNo}`;
    const created: Student = { ...newStudent, id };
    setStudents((prev) => [created, ...prev]);
    syncDoc('students', formatStudentDoc(created, activeSchool.id, activeAuthorizedGmails));
    showToast(`${newStudent.name} enrolled into Class ${newStudent.classId}`);
  };

  const handleSaveAdmission = (
    record: Omit<AdmissionFormRecord, 'id' | 'savedAt'>,
    alsoEnrollStudent: boolean
  ) => {
    const existingRecord = savedAdmissions.find((r) => r.registrationNo === record.registrationNo);
    const savedRecord: AdmissionFormRecord = {
      ...record,
      id: existingRecord?.id ?? `adm-form-${Date.now()}`,
      savedAt: '26 Nov 2026',
    };
    setSavedAdmissions((prev) => {
      const existingIdx = prev.findIndex((r) => r.registrationNo === record.registrationNo);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = savedRecord;
        return next;
      }
      return [savedRecord, ...prev];
    });
    syncDoc(
      'admissionForms',
      formatAdmissionFormDoc(savedRecord, activeSchool.id, activeAuthorizedGmails)
    );

    if (alsoEnrollStudent) {
      const numericGrade = record.classLevel.replace(/(st|nd|rd|th)$/i, '');
      const candidateClassId = `${numericGrade}-${record.section}`;
      const matchedClass =
        CLASS_SECTIONS.find((c) => c.id === candidateClassId)?.id ??
        CLASS_SECTIONS.find((c) => c.id.startsWith(`${numericGrade}-`))?.id ??
        CLASS_SECTIONS[0].id;

      const exists = students.some(
        (s) => s.bForm === record.bForm || s.admissionNo === record.schoolEnrolmentNo
      );
      if (!exists) {
        const nextRoll = String(810 + students.filter((s) => s.classId === matchedClass).length + 1);
        const createdStudent: Student = {
          id: `${matchedClass.replace('-', '')}-${nextRoll}-${Date.now().toString().slice(-3)}`,
          rollNo: nextRoll,
          admissionNo: record.schoolEnrolmentNo,
          name: record.studentName,
          fatherName: record.fatherName,
          fatherCnic: record.fatherCnic,
          fatherOccupation: 'Guardian',
          bForm: record.bForm,
          dob: record.dob,
          gender: 'M',
          bloodGroup: 'B+',
          address: record.homeAddress,
          previousSchool: record.previousSchool || 'Admission Form Entry',
          classId: matchedClass,
          guardianPhone: record.whatsappNumber,
          photoUrl: record.photoUrl,
          historicalAttendancePct: 100,
          previousTermAvg: 80,
          photoCompliant: Boolean(record.photoUrl),
        };
        setStudents((prev) => [createdStudent, ...prev]);
        syncDoc(
          'students',
          formatStudentDoc(createdStudent, activeSchool.id, activeAuthorizedGmails)
        );
      }
    }

    appendAudit(
      'ADMISSION_FORM_SAVED',
      `${record.registrationNo} · ${record.studentName}`,
      `Class ${record.classLevel}-${record.section}${record.specialGroup ? ` (${record.specialGroup})` : ''}`
    );
    showToast(
      `Admission Form ${record.registrationNo} saved${alsoEnrollStudent ? ' & synced to roster' : ''}`
    );
  };

  const handleVerifyStudentPhoto = (studentId: string) => {
    const st = students.find((s) => s.id === studentId);
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, photoCompliant: true } : s))
    );
    if (st) {
      syncDoc(
        'students',
        formatStudentDoc({ ...st, photoCompliant: true }, activeSchool.id, activeAuthorizedGmails)
      );
      appendAudit('PHOTO_VERIFIED', `${st.name} (Roll #${st.rollNo})`, 'Pending -> CR-80 Portrait Verified');
      showToast(`Biometric portrait verified for ${st.name}`);
    }
  };

  // Timetable handlers
  const handleAddSlot = (slot: Omit<TimetableSlot, 'id'>) => {
    const id = `tt-${Date.now()}`;
    const created: TimetableSlot = { ...slot, id };
    setTimetableSlots((prev) => [...prev, created]);
    syncDoc('timetableSlots', formatTimetableDoc(created, activeSchool.id, activeAuthorizedGmails));
    appendAudit(
      'TIMETABLE_SLOT_LOCKED',
      `${slot.day} P${slot.period} · Class ${slot.classId}`,
      `Assigned ${slot.subject} (${slot.room})`
    );
    showToast(`Locked ${slot.subject} (${slot.room}) for ${slot.day} Period ${slot.period}`);
  };

  const handleDeleteSlot = (slotId: string) => {
    setTimetableSlots((prev) => prev.filter((s) => s.id !== slotId));
    if (canSyncFirestore) {
      void deleteFirestoreDoc('timetableSlots', slotId).catch((err) => {
        console.error('Firestore delete timetableSlots error:', err);
      });
    }
    showToast('Timetable slot removed');
  };

  const handleCopyDaySlots = (
    sourceDay: TimetableSlot['day'],
    targetDay: TimetableSlot['day'],
    classId: string
  ) => {
    if (role === 'teacher') {
      showToast('RBAC Restriction: Principal (HM) Gmail session required to modify master timetable');
      return;
    }
    const sourceSlots = timetableSlots.filter((s) => s.day === sourceDay && s.classId === classId);
    if (sourceSlots.length === 0) {
      showToast(`No periods on ${sourceDay} for Class ${classId} to copy`);
      return;
    }
    const additions: TimetableSlot[] = [];
    let skipped = 0;
    for (const src of sourceSlots) {
      const targetMatches = timetableSlots.filter(
        (s) => s.day === targetDay && s.period === src.period
      );
      const conflict = targetMatches.some(
        (s) =>
          s.classId === classId ||
          s.teacherEmpId === src.teacherEmpId ||
          s.room.toLowerCase() === src.room.toLowerCase()
      );
      if (conflict) {
        skipped += 1;
      } else {
        additions.push({
          ...src,
          id: `tt-${Date.now()}-${src.period}`,
          day: targetDay,
        });
      }
    }
    if (additions.length > 0) {
      setTimetableSlots((prev) => [...prev, ...additions]);
      for (const added of additions) {
        syncDoc('timetableSlots', formatTimetableDoc(added, activeSchool.id, activeAuthorizedGmails));
      }
      appendAudit(
        'TIMETABLE_SLOT_LOCKED',
        `${targetDay} · Class ${classId}`,
        `Copied ${additions.length} slots from ${sourceDay}`
      );
    }
    showToast(
      skipped > 0
        ? `Copied ${additions.length} periods to ${targetDay} (${skipped} skipped due to collision)`
        : `Copied ${additions.length} periods from ${sourceDay} to ${targetDay}`
    );
  };

  // Gazette & Certificates
  const handlePublishGazette = () => {
    setGazettePublished(true);
    syncDoc(
      'appSettings',
      formatAppSettingDoc(academicSession, true, activeSchool.id, activeAuthorizedGmails)
    );
    appendAudit('MARKS_MODIFIED', 'AY 2025–26 Mid-Term Gazette', 'Provisional -> Signed & Published (BPS-18)');
    showToast('Mid-Term Examination Gazette signed & published');
  };

  const handleIssueCertificate = (cert: Omit<CertificateRecord, 'id' | 'serialNo'>) => {
    const serialNo = `${cert.type === 'SLC' ? 'SLC' : 'CRT'}-2026-LHR-${Math.floor(500 + Math.random() * 499)}`;
    const newCert: CertificateRecord = { ...cert, id: `cert-${Date.now()}`, serialNo };
    setCertificates((prev) => [newCert, ...prev]);
    syncDoc(
      'certificates',
      formatCertificateDoc(newCert, activeSchool.id, activeAuthorizedGmails)
    );
    appendAudit(
      'CERTIFICATE_ISSUED',
      `${serialNo} · ${cert.studentName}`,
      `Issued ${cert.type} (SIS: ${cert.studentStatusAfter})`
    );
    showToast(`${cert.type} Certificate (${serialNo}) issued for ${cert.studentName}`);
  };

  // Finance & Transfers
  const handleAddVoucher = (v: Omit<NsbVoucher, 'id'>) => {
    const id = `VCH-${Math.floor(842 + Math.random() * 150)}`;
    const created: NsbVoucher = { ...v, id };
    setNsbVouchers((prev) => [created, ...prev]);
    syncDoc('nsbVouchers', formatNsbVoucherDoc(created, activeSchool.id, activeAuthorizedGmails));
    appendAudit(
      'NSB_VOUCHER_RECORDED',
      `${id} · PKR ${v.amount.toLocaleString()}`,
      `Posted ${v.type.toUpperCase()} (${v.category})`
    );
    showToast(`Voucher ${id} posted to NSB Public Cashbook`);
  };

  const handleMarkFeePaid = (feeId: string, paymentMode: string) => {
    const target = fees.find((f) => f.id === feeId);
    const receiptNo = `RCP-2026-LHR-${Math.floor(845 + Math.random() * 150)}`;
    setFees((prev) =>
      prev.map((f) =>
        f.id === feeId
          ? { ...f, status: 'paid', paymentMode, receiptNo, date: '2026-11-26' }
          : f
      )
    );
    if (target) {
      const updated: FeeRecord = {
        ...target,
        status: 'paid',
        paymentMode,
        receiptNo,
        date: '2026-11-26',
      };
      syncDoc('feeRecords', formatFeeDoc(updated, activeSchool.id, activeAuthorizedGmails));
      appendAudit(
        'FEE_RECEIPT_ISSUED',
        `${receiptNo} · ${target.studentName}`,
        `Pending -> Paid PKR ${target.amount.toLocaleString()} (${paymentMode})`
      );
      showToast(`Fee collected (${receiptNo}) · SMS alert queued for guardian`);
    }
  };

  const handleAddTransfer = (tr: Omit<TransferRecord, 'id'>) => {
    const created: TransferRecord = { ...tr, id: `tr-${Date.now()}` };
    setTransfers((prev) => [created, ...prev]);
    syncDoc('transfers', formatTransferDoc(created, activeSchool.id, activeAuthorizedGmails));
    appendAudit(
      'STUDENT_TRANSFERRED',
      `${tr.personName} (${tr.orderOrSlcNo})`,
      `${tr.direction} -> ${tr.institution}`
    );
    showToast(`Transfer registered for ${tr.personName}`);
  };

  // Leaves & Inventory
  const handleDecideLeave = (leaveId: string, decision: 'approved' | 'rejected') => {
    if (role === 'teacher') {
      showToast('RBAC Restriction: Principal (HM) Gmail session required to approve or reject leaves');
      return;
    }
    const lv = leaveRequests.find((l) => l.id === leaveId);
    setLeaveRequests((prev) =>
      prev.map((l) =>
        l.id === leaveId
          ? {
              ...l,
              status: decision,
              reviewedBy: 'M. Tariq Mahmood (BPS-18)',
              reviewedAt: '2026-11-26 · Just now',
            }
          : l
      )
    );
    if (lv) {
      const updated: LeaveRequest = {
        ...lv,
        status: decision,
        reviewedBy: 'M. Tariq Mahmood (BPS-18)',
        reviewedAt: '2026-11-26 · Just now',
      };
      syncDoc(
        'leaveRequests',
        formatLeaveRequestDoc(updated, activeSchool.id, activeAuthorizedGmails)
      );
      appendAudit(
        decision === 'approved' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
        `${lv.id} · ${lv.applicantName}`,
        `Pending -> ${decision.toUpperCase()} (${lv.days} days)`
      );
      showToast(`Leave ${lv.id} (${lv.applicantName}) ${decision}`);
    }
  };

  const handleApplyLeave = (req: Omit<LeaveRequest, 'id' | 'status'>) => {
    const id = `LV-2026-${Math.floor(105 + Math.random() * 890)}`;
    const created: LeaveRequest = { ...req, id, status: 'pending' };
    setLeaveRequests((prev) => [created, ...prev]);
    syncDoc(
      'leaveRequests',
      formatLeaveRequestDoc(created, activeSchool.id, activeAuthorizedGmails)
    );
    showToast(`Leave application ${id} submitted to Headmaster queue`);
  };

  const handleAddInventoryItem = (item: Omit<InventoryItem, 'id'>) => {
    const created: InventoryItem = { ...item, id: `inv-${Date.now()}` };
    setInventory((prev) => [created, ...prev]);
    syncDoc(
      'inventoryItems',
      formatInventoryDoc(created, activeSchool.id, activeAuthorizedGmails)
    );
    showToast(`${item.name} added to Stock Register`);
  };

  const handleAuditInventoryItem = (itemId: string) => {
    const target = inventory.find((i) => i.id === itemId);
    setInventory((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, lastAudited: '2026-11-26' } : i))
    );
    if (target) {
      syncDoc(
        'inventoryItems',
        formatInventoryDoc(
          { ...target, lastAudited: '2026-11-26' },
          activeSchool.id,
          activeAuthorizedGmails
        )
      );
    }
    showToast('Asset physically verified for Nov 2026');
  };

  const handleStockTransaction = (
    itemId: string,
    mode: StockTransactionMode,
    quantity: number,
    recipientOrNote: string
  ) => {
    const target = inventory.find((i) => i.id === itemId);
    if (!target) return;
    const isDeduction = mode === 'issue' || mode === 'writeoff';
    if (isDeduction && quantity > target.quantity) {
      showToast('Zero-Negative Guard: Insufficient store balance');
      return;
    }
    const nextQty = isDeduction ? target.quantity - quantity : target.quantity + quantity;
    const updated: InventoryItem = {
      ...target,
      quantity: nextQty,
      condition: mode === 'writeoff' && nextQty === 0 ? 'Condemned' : target.condition,
      lastAudited: '2026-11-26',
    };
    setInventory((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
    syncDoc(
      'inventoryItems',
      formatInventoryDoc(updated, activeSchool.id, activeAuthorizedGmails)
    );
    appendAudit(
      'STOCK_VOUCHER_POSTED',
      `${target.assetCode} · ${target.name}`,
      `${mode.toUpperCase()} ${quantity} ${target.unit ?? 'Units'} (${target.quantity} -> ${nextQty}) · ${recipientOrNote}`
    );
    showToast(`Voucher posted: ${target.assetCode} balance updated to ${nextQty}`);
  };

  const handleUpdateAcademicSession = (next: AcademicSessionState) => {
    setAcademicSession(next);
    syncDoc(
      'appSettings',
      formatAppSettingDoc(next, gazettePublished, activeSchool.id, activeAuthorizedGmails)
    );
    appendAudit(
      'ACADEMIC_SESSION_UPDATED',
      `Session ${next.activeYear}`,
      `Status -> ${next.status} (${next.elapsedDays}/${next.totalDays} days)`
    );
    showToast(`Academic cycle updated: ${next.activeYear} (${next.status})`);
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleSelectNotification = (item: NotificationItem) => {
    setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
    setNotificationsOpen(false);
    if (item.targetTab) handleNavigate(item.targetTab, item.targetClassId);
  };

  const handleTogglePreference = (key: keyof TeacherPreferences) => {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Super Admin Governance Handlers
  const handleSelectActiveSchool = (schoolId: string) => {
    const target = schools.find((s) => s.id === schoolId);
    if (!target) return;
    setActiveSchoolId(schoolId);
    showToast(`Isolated Campus Context switched to ${target.name} (EMIS ${target.emisCode})`);
  };

  const handleCreateSchool = (
    schoolData: Omit<
      ManagedSchool,
      | 'id'
      | 'studentCount'
      | 'teacherCount'
      | 'attendancePct'
      | 'nsbBalance'
      | 'feeCollected'
      | 'certificatesIssued'
    >
  ) => {
    const newId = `sch-${Date.now()}`;
    const created: ManagedSchool = {
      ...schoolData,
      id: newId,
      studentCount: 0,
      teacherCount: 0,
      attendancePct: 100,
      nsbBalance: 0,
      feeCollected: 0,
      certificatesIssued: 0,
    };
    setSchools((prev) => [created, ...prev]);
    syncDoc('schools', formatSchoolDoc(created, adminsPrincipals, managedTeachers));
    appendAudit(
      'SCHOOL_CREATED',
      `${created.name} (EMIS ${created.emisCode})`,
      `Registered ${created.schoolCode} (${created.status})`
    );
    showToast(`Registered ${created.name} · EMIS ${created.emisCode}`);
  };

  const handleUpdateSchool = (schoolId: string, patch: Partial<ManagedSchool>) => {
    const existing = schools.find((s) => s.id === schoolId);
    setSchools((prev) => prev.map((s) => (s.id === schoolId ? { ...s, ...patch } : s)));
    if (existing) {
      const updated = { ...existing, ...patch };
      syncDoc('schools', formatSchoolDoc(updated, adminsPrincipals, managedTeachers));
      const transition = patch.status
        ? `${existing.status} -> ${patch.status}`
        : `Updated EMIS ${patch.emisCode ?? existing.emisCode} & campus profile`;
      appendAudit('SCHOOL_UPDATED', `${patch.name ?? existing.name}`, transition);
      showToast(`Updated ${patch.name ?? existing.name} (${transition})`);
    }
  };

  const handleDeleteSchool = (schoolId: string) => {
    if (role !== 'super-admin') {
      showToast('Access Restricted: Only Super Admin can delete a school.');
      return;
    }
    const target = schools.find((s) => s.id === schoolId);
    if (!target) return;
    if (schools.length <= 1) {
      showToast('At least one school must remain in the network. Use Reset School instead.');
      return;
    }

    const remainingSchools = schools.filter((s) => s.id !== schoolId);
    const nextActiveSchool =
      remainingSchools.find((s) => s.status === 'Active') ?? remainingSchools[0];

    const modifiedAdmins: AdminPrincipalRecord[] = [];
    const nextAdmins = adminsPrincipals.map((a) => {
      if (!a.assignedSchoolIds.includes(schoolId)) return a;
      const updated = {
        ...a,
        assignedSchoolIds: a.assignedSchoolIds.filter((id) => id !== schoolId),
      };
      modifiedAdmins.push(updated);
      return updated;
    });

    const nextTeachers = managedTeachers.filter((t) => t.schoolId !== schoolId);

    setSchools(remainingSchools);
    setAdminsPrincipals(nextAdmins);
    setManagedTeachers(nextTeachers);

    if (activeSchoolId === schoolId) {
      setActiveSchoolId(nextActiveSchool.id);
      setStudents([]);
      setSavedAdmissions([]);
      setAttendanceRecords({});
      setExamLedgers({});
      setTimetableSlots([]);
      setInventory([]);
      setCertificates([]);
      setFees([]);
      setNsbVouchers([]);
      setTransfers([]);
      setLeaveRequests([]);
      setGazettePublished(false);
      setAcademicSession({
        activeYear: nextActiveSchool.academicYear || 'AY 2025–26',
        status: 'Open',
        elapsedDays: 0,
        totalDays: 165,
      });
    }

    if (canSyncFirestore) {
      for (const adm of modifiedAdmins) {
        syncDoc('adminsPrincipals', formatAdminPrincipalDoc(adm));
      }
      for (const sch of remainingSchools) {
        if (modifiedAdmins.some((a) => a.assignedSchoolIds.includes(sch.id))) {
          void syncSchoolAccessList(sch, nextAdmins, nextTeachers).catch(() => {});
        }
      }
      void deleteSchoolScopedFirestoreData(schoolId).catch((err) => {
        console.error('Firestore delete school error:', err);
      });
    }

    const fallbackGmails = buildAuthorizedGmailsForSchool(
      nextActiveSchool.id,
      nextAdmins,
      nextTeachers
    );
    appendAudit(
      'SCHOOL_DELETED',
      `${target.name} (EMIS ${target.emisCode})`,
      `Deleted ${target.schoolCode} & scoped records by ${activePersona.name} · Switched context -> ${nextActiveSchool.schoolCode}`,
      {
        schoolId: nextActiveSchool.id,
        emisCode: target.emisCode,
        authorizedGmails: fallbackGmails,
      }
    );
    showToast(`Deleted ${target.name} (EMIS ${target.emisCode}) and logged to Audit Trail`);
  };

  const handleResetSchool = (schoolId: string, mode: 'clean' | 'baseline') => {
    if (role !== 'super-admin') {
      showToast('Access Restricted: Only Super Admin can reset school data.');
      return;
    }
    const target = schools.find((s) => s.id === schoolId);
    if (!target) return;

    const baselinePrimary = INITIAL_MANAGED_SCHOOLS.find((s) => s.id === 'sch-ghs-1');
    const isPrimaryBaseline = mode === 'baseline' && schoolId === 'sch-ghs-1' && baselinePrimary;

    const updatedSchool: ManagedSchool = isPrimaryBaseline
      ? {
          ...target,
          studentCount: baselinePrimary.studentCount,
          teacherCount: baselinePrimary.teacherCount,
          attendancePct: baselinePrimary.attendancePct,
          nsbBalance: baselinePrimary.nsbBalance,
          feeCollected: baselinePrimary.feeCollected,
          certificatesIssued: baselinePrimary.certificatesIssued,
        }
      : {
          ...target,
          attendancePct: 100,
          nsbBalance: 0,
          feeCollected: 0,
          certificatesIssued: 0,
        };

    setSchools((prev) => prev.map((s) => (s.id === schoolId ? updatedSchool : s)));

    if (schoolId === activeSchoolId) {
      if (isPrimaryBaseline) {
        setStudents(STUDENTS);
        setSavedAdmissions(INITIAL_ADMISSION_FORMS);
        setAttendanceRecords(INITIAL_ATTENDANCE);
        setExamLedgers(INITIAL_EXAM_LEDGERS);
        setTimetableSlots(INITIAL_TIMETABLE);
        setInventory(INITIAL_INVENTORY);
        setCertificates(INITIAL_CERTIFICATES);
        setFees(INITIAL_FEES);
        setNsbVouchers(INITIAL_NSB_VOUCHERS);
        setTransfers(INITIAL_TRANSFERS);
        setLeaveRequests(INITIAL_LEAVE_REQUESTS);
        setGazettePublished(false);
        setAcademicSession(INITIAL_ACADEMIC_SESSION);
      } else {
        setSavedAdmissions([]);
        setAttendanceRecords({});
        setExamLedgers({});
        setInventory([]);
        setCertificates([]);
        setFees([]);
        setNsbVouchers([]);
        setTransfers([]);
        setLeaveRequests([]);
        setGazettePublished(false);
        setAcademicSession({
          activeYear: updatedSchool.academicYear || 'AY 2025–26',
          status: 'Open',
          elapsedDays: 0,
          totalDays: 165,
        });
      }
    }

    if (canSyncFirestore) {
      void resetSchoolScopedFirestoreData(
        updatedSchool,
        adminsPrincipals,
        managedTeachers,
        mode,
        isPrimaryBaseline
          ? {
              students: STUDENTS,
              savedAdmissions: INITIAL_ADMISSION_FORMS,
              attendanceRecords: INITIAL_ATTENDANCE,
              examLedgers: INITIAL_EXAM_LEDGERS,
              timetableSlots: INITIAL_TIMETABLE,
              inventory: INITIAL_INVENTORY,
              certificates: INITIAL_CERTIFICATES,
              fees: INITIAL_FEES,
              nsbVouchers: INITIAL_NSB_VOUCHERS,
              transfers: INITIAL_TRANSFERS,
              leaveRequests: INITIAL_LEAVE_REQUESTS,
              academicSession: INITIAL_ACADEMIC_SESSION,
              gazettePublished: false,
            }
          : undefined
      ).catch((err) => {
        console.error('Firestore reset school error:', err);
      });
    }

    const resetStamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const targetGmails = buildAuthorizedGmailsForSchool(
      updatedSchool.id,
      adminsPrincipals,
      managedTeachers
    );
    appendAudit(
      'SCHOOL_RESET',
      `${updatedSchool.name} (EMIS ${updatedSchool.emisCode})`,
      `${mode === 'baseline' ? 'Restored Initial Baseline' : 'Clean Slate Reset'} by ${activePersona.name} at ${resetStamp}`,
      {
        schoolId: updatedSchool.id,
        emisCode: updatedSchool.emisCode,
        authorizedGmails: targetGmails,
      }
    );
    showToast(
      `${updatedSchool.name} ${mode === 'baseline' ? 'restored to initial baseline' : 'reset to clean slate'}`
    );
  };

  const isLoginGmailTaken = (
    normalized: string,
    excludeAdminId?: string,
    excludeTeacherId?: string
  ): boolean => {
    if (!normalized) return false;
    if (normalized === MASTER_SUPER_ADMIN_GMAIL) return true;
    if (
      adminsPrincipals.some(
        (a) => a.id !== excludeAdminId && normalizeGmail(a.loginGmail) === normalized
      )
    ) {
      return true;
    }
    if (
      managedTeachers.some(
        (t) => t.id !== excludeTeacherId && normalizeGmail(t.loginGmail) === normalized
      )
    ) {
      return true;
    }
    return false;
  };

  const handleUpdateAdminLoginGmail = (adminId: string, rawGmail: string): boolean => {
    const normalized = normalizeGmail(rawGmail);
    if (normalized && !isValidGmailAddress(normalized)) {
      showToast('Enter a valid Gmail address ending in @gmail.com (or revoke to clear).');
      return false;
    }
    if (normalized && isLoginGmailTaken(normalized, adminId)) {
      showToast(`"${normalized}" is already bound to another TaleemERP account.`);
      return false;
    }
    const target = adminsPrincipals.find((a) => a.id === adminId);
    if (!target) return false;
    const updatedTarget = { ...target, loginGmail: normalized };
    const nextAdmins = adminsPrincipals.map((a) => (a.id === adminId ? updatedTarget : a));
    setAdminsPrincipals(nextAdmins);
    syncDoc('adminsPrincipals', formatAdminPrincipalDoc(updatedTarget));
    if (canSyncFirestore) {
      for (const sid of target.assignedSchoolIds) {
        const sch = schools.find((s) => s.id === sid);
        if (sch) void syncSchoolAccessList(sch, nextAdmins, managedTeachers).catch(() => {});
      }
    }
    appendAudit(
      'PRINCIPAL_GMAIL_UPDATED',
      `${target.name} (${target.empId})`,
      normalized
        ? `Login Gmail -> ${normalized}`
        : `Revoked Login Gmail (${target.loginGmail || 'none'})`
    );
    showToast(
      normalized
        ? `Authorized Login Gmail saved for ${target.name}: ${normalized}`
        : `Login Gmail revoked for ${target.name}`
    );
    return true;
  };

  const handleUpdateTeacherLoginGmail = (teacherId: string, rawGmail: string): boolean => {
    const normalized = normalizeGmail(rawGmail);
    if (normalized && !isValidGmailAddress(normalized)) {
      showToast('Enter a valid Gmail address ending in @gmail.com (or revoke to clear).');
      return false;
    }
    if (normalized && isLoginGmailTaken(normalized, undefined, teacherId)) {
      showToast(`"${normalized}" is already bound to another TaleemERP account.`);
      return false;
    }
    const target = managedTeachers.find((t) => t.id === teacherId);
    if (!target) return false;
    const updatedTarget = { ...target, loginGmail: normalized };
    const nextTeachers = managedTeachers.map((t) => (t.id === teacherId ? updatedTarget : t));
    setManagedTeachers(nextTeachers);
    syncDoc('teachers', formatTeacherDoc(updatedTarget, adminsPrincipals));
    if (canSyncFirestore) {
      const sch = schools.find((s) => s.id === target.schoolId);
      if (sch) void syncSchoolAccessList(sch, adminsPrincipals, nextTeachers).catch(() => {});
    }
    appendAudit(
      'STAFF_GMAIL_UPDATED',
      `${target.name} (${target.empId})`,
      normalized
        ? `Login Gmail -> ${normalized}`
        : `Revoked Login Gmail (${target.loginGmail || 'none'})`
    );
    showToast(
      normalized
        ? `Staff Login Gmail saved for ${target.name}: ${normalized}`
        : `Staff Login Gmail revoked for ${target.name}`
    );
    return true;
  };

  const handleCreateCampusStaff = (
    staffData: Omit<ManagedTeacherAssignment, 'id' | 'history'>
  ): boolean => {
    const normalized = normalizeGmail(staffData.loginGmail);
    if (!isValidGmailAddress(normalized)) {
      showToast('Authorized Login Gmail ending in @gmail.com is required.');
      return false;
    }
    if (isLoginGmailTaken(normalized)) {
      showToast(`"${normalized}" is already bound to another TaleemERP account.`);
      return false;
    }
    const targetSchool = schools.find((s) => s.id === staffData.schoolId);
    const created: ManagedTeacherAssignment = {
      ...staffData,
      loginGmail: normalized,
      id: `tch-${Date.now()}`,
      history: [
        {
          date: '26 Nov 2026',
          fromSchoolName: 'Principal Staff Registry',
          toSchoolName: targetSchool?.name ?? 'Assigned Campus',
          orderNo: `HM-STAFF-2026-${Math.floor(100 + Math.random() * 899)}`,
        },
      ],
    };
    const nextTeachers = [created, ...managedTeachers];
    setManagedTeachers(nextTeachers);
    syncDoc('teachers', formatTeacherDoc(created, adminsPrincipals));
    if (canSyncFirestore && targetSchool) {
      void syncSchoolAccessList(targetSchool, adminsPrincipals, nextTeachers).catch(() => {});
    }
    appendAudit(
      'STAFF_GMAIL_UPDATED',
      `${created.name} (${created.empId})`,
      `Staff profile created · Login Gmail: ${normalized}`
    );
    showToast(`${created.name} added with authorized Login Gmail ${normalized}`);
    return true;
  };

  const handleCreateAdminPrincipal = (rec: Omit<AdminPrincipalRecord, 'id'>) => {
    const id = `adm-${Date.now()}`;
    const created: AdminPrincipalRecord = { ...rec, id };
    const nextAdmins = [created, ...adminsPrincipals];
    setAdminsPrincipals(nextAdmins);
    syncDoc('adminsPrincipals', formatAdminPrincipalDoc(created));
    if (rec.role === 'Principal / HM' && rec.assignedSchoolIds[0]) {
      const targetSchoolId = rec.assignedSchoolIds[0];
      setSchools((prev) =>
        prev.map((s) => (s.id === targetSchoolId ? { ...s, principalId: id } : s))
      );
    }
    if (canSyncFirestore) {
      for (const sid of rec.assignedSchoolIds) {
        const sch = schools.find((s) => s.id === sid);
        if (sch) {
          const updatedSch =
            rec.role === 'Principal / HM' && sid === rec.assignedSchoolIds[0]
              ? { ...sch, principalId: id }
              : sch;
          void syncSchoolAccessList(updatedSch, nextAdmins, managedTeachers).catch(() => {});
        }
      }
    }
    appendAudit(
      'ADMIN_ASSIGNED',
      `${rec.name} (${rec.empId})`,
      `Created ${rec.role} · Assigned ${rec.assignedSchoolIds.length} school(s)`
    );
    showToast(`${rec.role} ${rec.name} added to governance roster`);
  };

  const handleUpdateAdminSchools = (adminId: string, schoolIds: string[]) => {
    const target = adminsPrincipals.find((a) => a.id === adminId);
    const nextAdmins = adminsPrincipals.map((a) =>
      a.id === adminId ? { ...a, assignedSchoolIds: schoolIds } : a
    );
    setAdminsPrincipals(nextAdmins);
    if (target) {
      const updatedTarget = { ...target, assignedSchoolIds: schoolIds };
      syncDoc('adminsPrincipals', formatAdminPrincipalDoc(updatedTarget));
      if (canSyncFirestore) {
        const touchedIds = new Set([...target.assignedSchoolIds, ...schoolIds]);
        for (const sid of touchedIds) {
          const sch = schools.find((s) => s.id === sid);
          if (sch) void syncSchoolAccessList(sch, nextAdmins, managedTeachers).catch(() => {});
        }
      }
      appendAudit(
        'ADMIN_ASSIGNED',
        `${target.name} (${target.empId})`,
        `Assigned schools updated (${schoolIds.length} active)`
      );
      showToast(`Updated assigned campuses for ${target.name}`);
    }
  };

  const handleAssignPrincipalToSchool = (principalId: string, schoolId: string) => {
    const principal = adminsPrincipals.find((a) => a.id === principalId);
    const school = schools.find((s) => s.id === schoolId);
    const nextAdmins = adminsPrincipals.map((a) => {
      if (a.id === principalId) {
        return { ...a, assignedSchoolIds: schoolId ? [schoolId] : [] };
      }
      if (schoolId && a.role === 'Principal / HM' && a.assignedSchoolIds.includes(schoolId)) {
        return { ...a, assignedSchoolIds: a.assignedSchoolIds.filter((id) => id !== schoolId) };
      }
      return a;
    });
    const nextSchools = schools.map((s) => {
      if (s.id === schoolId) return { ...s, principalId };
      if (s.principalId === principalId && s.id !== schoolId) {
        return { ...s, principalId: undefined };
      }
      return s;
    });
    setAdminsPrincipals(nextAdmins);
    setSchools(nextSchools);
    if (canSyncFirestore) {
      for (const adm of nextAdmins) {
        if (adm.id === principalId || adm.role === 'Principal / HM') {
          syncDoc('adminsPrincipals', formatAdminPrincipalDoc(adm));
        }
      }
      for (const sch of nextSchools) {
        if (sch.id === schoolId || sch.principalId === principalId) {
          void syncSchoolAccessList(sch, nextAdmins, managedTeachers).catch(() => {});
        }
      }
    }
    if (principal) {
      appendAudit(
        'PRINCIPAL_ASSIGNED',
        `${principal.name} (${principal.bps})`,
        school ? `Assigned Principal -> ${school.name}` : 'Unassigned from campus'
      );
      showToast(
        school
          ? `${principal.name} posted as Principal at ${school.name}`
          : `${principal.name} unassigned from campus`
      );
    }
  };

  const handleToggleAdminStatus = (adminId: string) => {
    const target = adminsPrincipals.find((a) => a.id === adminId);
    if (!target) return;
    const nextStatus: 'Active' | 'Suspended' = target.status === 'Active' ? 'Suspended' : 'Active';
    const updatedTarget = { ...target, status: nextStatus };
    const nextAdmins = adminsPrincipals.map((a) => (a.id === adminId ? updatedTarget : a));
    setAdminsPrincipals(nextAdmins);
    syncDoc('adminsPrincipals', formatAdminPrincipalDoc(updatedTarget));
    appendAudit(
      'ADMIN_ASSIGNED',
      `${target.name} (${target.empId})`,
      `Access ${target.status} -> ${nextStatus}`
    );
    showToast(`${target.name} access set to ${nextStatus}`);
  };

  const handleCreateTeacherAssignment = (
    teacherData: Omit<ManagedTeacherAssignment, 'id' | 'history'>
  ) => {
    const targetSchool = schools.find((s) => s.id === teacherData.schoolId);
    const created: ManagedTeacherAssignment = {
      ...teacherData,
      id: `tch-${Date.now()}`,
      history: [
        {
          date: '26 Nov 2026',
          fromSchoolName: 'SED Initial Posting',
          toSchoolName: targetSchool?.name ?? 'Assigned Campus',
          orderNo: `SED-POST-2026-${Math.floor(100 + Math.random() * 899)}`,
        },
      ],
    };
    const nextTeachers = [created, ...managedTeachers];
    setManagedTeachers(nextTeachers);
    syncDoc('teachers', formatTeacherDoc(created, adminsPrincipals));
    if (canSyncFirestore && targetSchool) {
      void syncSchoolAccessList(targetSchool, adminsPrincipals, nextTeachers).catch(() => {});
    }
    appendAudit(
      'ADMIN_ASSIGNED',
      `${created.name} (${created.empId})`,
      `Posted to ${targetSchool?.schoolCode ?? created.schoolId} · ${created.classId} (${created.subject})`
    );
    showToast(`${created.name} posted to ${targetSchool?.name ?? 'campus'}`);
  };

  const handleUpdateTeacherAssignment = (
    teacherId: string,
    patch: Pick<ManagedTeacherAssignment, 'classId' | 'section' | 'subject'>
  ) => {
    const target = managedTeachers.find((t) => t.id === teacherId);
    setManagedTeachers((prev) =>
      prev.map((t) => (t.id === teacherId ? { ...t, ...patch } : t))
    );
    if (target) {
      const updated = { ...target, ...patch };
      syncDoc('teachers', formatTeacherDoc(updated, adminsPrincipals));
      appendAudit(
        'ADMIN_ASSIGNED',
        `${target.name} (${target.empId})`,
        `Assignment -> Class ${patch.classId} (${patch.section}) · ${patch.subject}`
      );
      showToast(`Updated timetable assignment for ${target.name}`);
    }
  };

  const handleTransferTeacher = (
    teacherId: string,
    toSchoolId: string,
    classId: string,
    section: string,
    subject: string,
    orderNo: string
  ) => {
    const teacher = managedTeachers.find((t) => t.id === teacherId);
    const fromSchool = schools.find((s) => s.id === teacher?.schoolId);
    const toSchool = schools.find((s) => s.id === toSchoolId);
    if (!teacher || !toSchool) return;

    const historyEntry = {
      date: '26 Nov 2026',
      fromSchoolName: fromSchool?.name ?? teacher.schoolId,
      toSchoolName: toSchool.name,
      orderNo: orderNo || `SED-ETR-2026-${Math.floor(400 + Math.random() * 599)}`,
    };

    const updatedTeacher: ManagedTeacherAssignment = {
      ...teacher,
      schoolId: toSchoolId,
      classId,
      section,
      subject,
      status: 'Transferred',
      history: [historyEntry, ...teacher.history],
    };
    const nextTeachers = managedTeachers.map((t) => (t.id === teacherId ? updatedTeacher : t));
    setManagedTeachers(nextTeachers);
    syncDoc('teachers', formatTeacherDoc(updatedTeacher, adminsPrincipals));
    if (canSyncFirestore) {
      if (fromSchool) void syncSchoolAccessList(fromSchool, adminsPrincipals, nextTeachers).catch(() => {});
      void syncSchoolAccessList(toSchool, adminsPrincipals, nextTeachers).catch(() => {});
    }
    appendAudit(
      'TEACHER_TRANSFERRED',
      `${teacher.name} (${teacher.empId})`,
      `${fromSchool?.schoolCode ?? 'Source'} -> ${toSchool.schoolCode} (${historyEntry.orderNo})`
    );
    showToast(`Transferred ${teacher.name} to ${toSchool.name} (history preserved)`);
  };

  const handleToggleRbacPermission = (permId: string, targetRole: 'headmaster' | 'teacher') => {
    const target = rbacMatrix.find((p) => p.id === permId);
    if (!target) return;
    const nextVal = !target[targetRole];
    const updated: RbacPermissionMatrixItem = { ...target, [targetRole]: nextVal };
    setRbacMatrix((prev) => prev.map((p) => (p.id === permId ? updated : p)));
    syncDoc('rbacPolicies', formatRbacDoc(updated, adminsPrincipals, managedTeachers));
    appendAudit(
      'RBAC_POLICY_UPDATED',
      `${target.module} · ${target.capability}`,
      `${targetRole === 'headmaster' ? 'Principal/HM' : 'Teacher'} -> ${nextVal ? 'ALLOWED' : 'RESTRICTED'}`
    );
    showToast(
      `RBAC policy updated for ${targetRole === 'headmaster' ? 'Principal/HM' : 'Teacher'}`
    );
  };

  const handleResetDemoData = () => {
    if (authSession?.role === 'admin' && authSession.assignedSchoolIds[0]) {
      setActiveSchoolId(authSession.assignedSchoolIds[0]);
    } else {
      setActiveSchoolId('sch-ghs-1');
    }
    setSchools(INITIAL_MANAGED_SCHOOLS);
    setAdminsPrincipals(INITIAL_ADMINS_PRINCIPALS);
    setManagedTeachers(INITIAL_MANAGED_TEACHERS);
    setRbacMatrix(INITIAL_RBAC_MATRIX);
    setStudents(STUDENTS);
    setAttendanceRecords(INITIAL_ATTENDANCE);
    setExamLedgers(INITIAL_EXAM_LEDGERS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setPreferences(INITIAL_PREFERENCES);
    setTimetableSlots(INITIAL_TIMETABLE);
    setNsbVouchers(INITIAL_NSB_VOUCHERS);
    setFees(INITIAL_FEES);
    setTransfers(INITIAL_TRANSFERS);
    setCertificates(INITIAL_CERTIFICATES);
    setLeaveRequests(INITIAL_LEAVE_REQUESTS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setInventory(INITIAL_INVENTORY);
    setGazettePublished(false);
    setAcademicSession(INITIAL_ACADEMIC_SESSION);
    setSavedAdmissions(INITIAL_ADMISSION_FORMS);
    showToast('Institutional sample ledger restored');
  };

  const nsbClosingBalance = useMemo(() => {
    if (nsbVouchers.length === 0) return activeSchool.nsbBalance;
    const inflows = nsbVouchers.filter((v) => v.type === 'inflow').reduce((s, v) => s + v.amount, 0);
    const expenses = nsbVouchers
      .filter((v) => v.type === 'expenditure')
      .reduce((s, v) => s + v.amount, 0);
    return 450000 + inflows - expenses;
  }, [nsbVouchers, activeSchool.nsbBalance]);

  const liveFeeCollected = useMemo(
    () => fees.filter((f) => f.status === 'paid').reduce((s, f) => s + f.amount, 0),
    [fees]
  );

  const liveAttendancePct = useMemo(() => {
    let presentOrLate = 0;
    let totalMarked = 0;
    for (const s of students) {
      const rec = attendanceRecords[`${TODAY_DATE}::${s.classId}`];
      const st = rec?.statuses[s.id];
      if (st) {
        totalMarked += 1;
        if (st === 'present' || st === 'late') presentOrLate += 1;
      }
    }
    if (totalMarked === 0) return activeSchool.attendancePct;
    return Number(((presentOrLate / totalMarked) * 100).toFixed(1));
  }, [students, attendanceRecords, activeSchool.attendancePct]);

  const roleScopedNotifications = useMemo(
    () =>
      notifications.filter(
        (n) => !n.targetTab || ALLOWED_TABS_BY_ROLE[role].includes(n.targetTab)
      ),
    [notifications, role]
  );

  const pendingLeavesCount = leaveRequests.filter((l) => l.status === 'pending').length;
  const unreadCount = roleScopedNotifications.filter((n) => !n.read).length;

  // Enforce dedicated Gmail login before accessing any role-exclusive dashboard
  if (!authSession) {
    return (
      <>
        <LoginScreen
          schools={schools}
          adminsPrincipals={adminsPrincipals}
          managedTeachers={managedTeachers}
          onSignIn={handleSignIn}
        />
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="no-print fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-inverse-surface text-inverse-on-surface text-[13px] font-medium shadow-lg flex items-center gap-2 max-w-[92vw]"
          >
            <span className="material-symbols-outlined text-[18px] text-primary-fixed shrink-0">
              check_circle
            </span>
            <span className="truncate">{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col bg-surface text-on-surface">
      <Header
        activeTab={effectiveTab}
        onSelectTab={(tab) => handleNavigate(tab)}
        onOpenModules={() => setModulesOpen(true)}
        school={activeSchool}
        activePersona={activePersona}
        role={role}
        signedInGmail={authSession.gmail}
        onSignOut={handleSignOut}
        unreadCount={unreadCount}
        onOpenNotifications={() => setNotificationsOpen(true)}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 pt-20 pb-24 lg:pb-10">
        {effectiveTab === 'super-admin' && role === 'super-admin' && (
          <SuperAdminScreen
            role={role}
            activeSchoolId={activeSchoolId}
            schools={schools}
            adminsPrincipals={adminsPrincipals}
            managedTeachers={managedTeachers}
            rbacMatrix={rbacMatrix}
            auditLogs={auditLogs}
            students={students}
            certificates={certificates}
            liveAttendancePct={liveAttendancePct}
            liveNsbBalance={nsbClosingBalance}
            liveFeeCollected={liveFeeCollected}
            onSelectActiveSchool={handleSelectActiveSchool}
            onCreateSchool={handleCreateSchool}
            onUpdateSchool={handleUpdateSchool}
            onDeleteSchool={handleDeleteSchool}
            onResetSchool={handleResetSchool}
            onCreateAdminPrincipal={handleCreateAdminPrincipal}
            onUpdateAdminLoginGmail={handleUpdateAdminLoginGmail}
            onUpdateAdminSchools={handleUpdateAdminSchools}
            onAssignPrincipalToSchool={handleAssignPrincipalToSchool}
            onToggleAdminStatus={handleToggleAdminStatus}
            onCreateTeacherAssignment={handleCreateTeacherAssignment}
            onUpdateTeacherAssignment={handleUpdateTeacherAssignment}
            onTransferTeacher={handleTransferTeacher}
            onToggleRbacPermission={handleToggleRbacPermission}
            onNavigate={(tab) => handleNavigate(tab)}
            onSwitchRole={() => {}}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'admin' && role === 'admin' && (
          <AdminDashboardScreen
            session={authSession}
            activeSchoolId={activeSchool.id ?? activeSchoolId}
            schools={schools}
            adminsPrincipals={adminsPrincipals}
            managedTeachers={managedTeachers}
            leaveRequests={leaveRequests}
            auditLogs={auditLogs}
            liveAttendancePct={liveAttendancePct}
            liveNsbBalance={nsbClosingBalance}
            liveFeeCollected={liveFeeCollected}
            onSelectActiveSchool={handleSelectActiveSchool}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'dashboard' && (role === 'headmaster' || role === 'teacher') && (
          <DashboardScreen
            school={activeSchool}
            role={role}
            teacher={activePersona}
            assignedClassIds={authSession.assignedClassIds}
            subjectScope={authSession.subjectScope}
            classes={scopedClassesForRole}
            students={students}
            attendanceRecords={attendanceRecords}
            examLedgers={examLedgers}
            examCycles={EXAM_CYCLES}
            notifications={roleScopedNotifications}
            nsbClosingBalance={nsbClosingBalance}
            pendingLeavesCount={pendingLeavesCount}
            onNavigate={handleNavigate}
          />
        )}

        {effectiveTab === 'classes' && (role === 'headmaster' || role === 'teacher') && (
          <ClassesScreen
            classes={scopedClassesForRole}
            students={students}
            selectedClassId={selectedClassId}
            onSelectClassId={setSelectedClassId}
            attendanceRecords={attendanceRecords}
            examLedgers={examLedgers}
            onAddStudent={handleAddStudent}
            onNavigate={handleNavigate}
            onOpenAdmissionForm={
              role === 'headmaster' ? () => handleNavigate('admission-form') : undefined
            }
          />
        )}

        {effectiveTab === 'admission-form' && role === 'headmaster' && (
          <AdmissionFormScreen
            school={activeSchool}
            headmaster={activePersona}
            students={students}
            savedAdmissions={savedAdmissions}
            onSaveAdmission={handleSaveAdmission}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'attendance' && (role === 'headmaster' || role === 'teacher') && (
          <AttendanceScreen
            classes={scopedClassesForRole}
            students={students}
            selectedClassId={selectedClassId}
            onSelectClassId={setSelectedClassId}
            attendanceRecords={attendanceRecords}
            onUpdateStatus={handleUpdateAttendanceStatus}
            onMarkAllPresent={handleMarkAllPresent}
            onSubmitAttendance={handleSubmitAttendance}
            onOpenRegister={() => handleNavigate('attendance-register', selectedClassId)}
          />
        )}

        {effectiveTab === 'attendance-register' && (role === 'headmaster' || role === 'teacher') && (
          <AttendanceRegisterScreen
            school={activeSchool}
            classes={scopedClassesForRole}
            students={students}
            selectedClassId={selectedClassId}
            onSelectClassId={setSelectedClassId}
            attendanceRecords={attendanceRecords}
            onNavigate={handleNavigate}
          />
        )}

        {effectiveTab === 'marks' && (role === 'headmaster' || role === 'teacher') && (
          <MarksScreen
            classes={scopedClassesForRole}
            students={students}
            examCycles={EXAM_CYCLES}
            selectedClassId={selectedClassId}
            onSelectClassId={setSelectedClassId}
            examLedgers={examLedgers}
            onUpdateMark={handleUpdateMark}
            onSaveDraft={handleSaveDraft}
            onSubmitLedger={handleSubmitLedger}
            onReopenLedger={handleReopenLedger}
          />
        )}

        {effectiveTab === 'timetable' && (role === 'headmaster' || role === 'teacher') && (
          <TimetableScreen
            school={activeSchool}
            classes={scopedClassesForRole}
            slots={timetableSlots}
            role={role}
            onAddSlot={handleAddSlot}
            onCopyDaySlots={handleCopyDaySlots}
            onDeleteSlot={handleDeleteSlot}
            onOpenAudit={() => handleNavigate('leave-audit')}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'gazette' && role === 'headmaster' && (
          <GazetteCertificatesScreen
            school={activeSchool}
            classes={CLASS_SECTIONS}
            students={students}
            examLedgers={examLedgers}
            certificates={certificates}
            gazettePublished={gazettePublished}
            role={role}
            academicSession={academicSession}
            inventory={inventory}
            leaveRequests={leaveRequests}
            onPublishGazette={handlePublishGazette}
            onIssueCertificate={handleIssueCertificate}
            onUpdateAcademicSession={handleUpdateAcademicSession}
            onNavigate={(tab) => handleNavigate(tab)}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'finance' && role === 'headmaster' && (
          <FinanceTransfersScreen
            school={activeSchool}
            vouchers={nsbVouchers}
            fees={fees}
            transfers={transfers}
            role={role}
            onAddVoucher={handleAddVoucher}
            onMarkFeePaid={handleMarkFeePaid}
            onAddTransfer={handleAddTransfer}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'id-cards' && role === 'headmaster' && (
          <IdCardsScreen
            school={activeSchool}
            students={students}
            teacher={INITIAL_TEACHER}
            headmaster={HEADMASTER_PROFILE}
          />
        )}

        {effectiveTab === 'compliance' && role === 'headmaster' && (
          <SchoolComplianceScreen
            school={activeSchool}
            students={students}
            onVerifyStudentPhoto={handleVerifyStudentPhoto}
          />
        )}

        {effectiveTab === 'leave-audit' && (role === 'headmaster' || role === 'teacher') && (
          <LeaveAuditScreen
            school={activeSchool}
            teacher={activePersona}
            role={role}
            leaveRequests={leaveRequests}
            auditLogs={auditLogs}
            campusTeachers={managedTeachers.filter((t) => t.schoolId === activeSchool.id)}
            onDecideLeave={handleDecideLeave}
            onApplyLeave={handleApplyLeave}
            onUpdateTeacherLoginGmail={
              role === 'headmaster' ? handleUpdateTeacherLoginGmail : undefined
            }
            onCreateCampusStaff={role === 'headmaster' ? handleCreateCampusStaff : undefined}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'inventory' && role === 'headmaster' && (
          <InventoryScreen
            school={activeSchool}
            items={inventory}
            role={role}
            onAddItem={handleAddInventoryItem}
            onAuditItem={handleAuditInventoryItem}
            onStockTransaction={handleStockTransaction}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'profile' && (
          <ProfileScreen
            teacher={activePersona}
            role={role}
            signedInGmail={authSession.gmail}
            onSignOut={handleSignOut}
            classes={scopedClassesForRole}
            preferences={preferences}
            onTogglePreference={handleTogglePreference}
            onNavigate={(tab) => handleNavigate(tab)}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </main>

      <BottomNav
        activeTab={effectiveTab}
        role={role}
        onSelectTab={(tab) => handleNavigate(tab)}
        onOpenModules={() => setModulesOpen(true)}
        onSignOut={handleSignOut}
      />

      <ModulesSheet
        open={modulesOpen}
        activeTab={effectiveTab}
        role={role}
        school={activeSchool}
        onClose={() => setModulesOpen(false)}
        onSelectTab={(tab) => handleNavigate(tab)}
      />

      <NotificationsSheet
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={roleScopedNotifications}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onSelectNotification={handleSelectNotification}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-inverse-surface text-inverse-on-surface text-[13px] font-medium shadow-lg flex items-center gap-2 max-w-[92vw]"
        >
          <span className="material-symbols-outlined text-[18px] text-primary-fixed shrink-0">
            check_circle
          </span>
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  isValidGmailAddress,
  MASTER_SUPER_ADMIN_GMAIL,
  normalizeGmail,
} from '../config/authConfig';
import { db, handleFirestoreError, OperationType } from '../config/firebase';
import {
  AcademicSessionState,
  AdminPrincipalRecord,
  AdmissionFormRecord,
  AttendanceDayRecord,
  AuditLogEntry,
  CertificateRecord,
  ExamLedger,
  FeeRecord,
  InventoryItem,
  LeaveRequest,
  ManagedSchool,
  ManagedTeacherAssignment,
  NsbVoucher,
  RbacPermissionMatrixItem,
  Student,
  TimetableSlot,
  TransferRecord,
  UserRole,
} from '../types';

export const BOOTSTRAPPED_SUPER_ADMIN_GMAILS = [
  'tronsmaster1@gmail.com',
  'superadmin.taleem@gmail.com',
];

export function isBootstrappedSuperAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const norm = normalizeGmail(email);
  return BOOTSTRAPPED_SUPER_ADMIN_GMAILS.includes(norm) || norm === MASTER_SUPER_ADMIN_GMAIL;
}

export function toFirestoreDocId(rawId: string): string {
  const cleaned = rawId
    .trim()
    .replace(/::/g, '__')
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 128);
  return cleaned || `doc-${Date.now()}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

function clampString(value: string | undefined, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function clampPhotoUrl(url: string | undefined): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  if (url.length > 240000) {
    // Prevent exceeding Firestore rule maxLength (250,000) or 1MB doc size
    return undefined;
  }
  return url;
}

// Cache of existing doc `createdAt` values so updates never mutate `createdAt`
const createdAtCache = new Map<string, Timestamp | unknown>();

function docCacheKey(collectionName: string, docId: string): string {
  return `${collectionName}/${docId}`;
}

export function buildAuthorizedGmailsForSchool(
  schoolId: string,
  adminsPrincipals: AdminPrincipalRecord[],
  managedTeachers: ManagedTeacherAssignment[]
): string[] {
  const set = new Set<string>([
    ...BOOTSTRAPPED_SUPER_ADMIN_GMAILS,
    MASTER_SUPER_ADMIN_GMAIL,
  ]);

  for (const ap of adminsPrincipals) {
    if (
      ap.status === 'Active' &&
      ap.assignedSchoolIds.includes(schoolId) &&
      isValidGmailAddress(ap.loginGmail)
    ) {
      set.add(normalizeGmail(ap.loginGmail));
    }
  }

  for (const t of managedTeachers) {
    if (t.schoolId === schoolId && isValidGmailAddress(t.loginGmail)) {
      set.add(normalizeGmail(t.loginGmail));
    }
  }

  return Array.from(set).slice(0, 25);
}

export function buildAllNetworkGmails(
  adminsPrincipals: AdminPrincipalRecord[],
  managedTeachers: ManagedTeacherAssignment[]
): string[] {
  const set = new Set<string>([
    ...BOOTSTRAPPED_SUPER_ADMIN_GMAILS,
    MASTER_SUPER_ADMIN_GMAIL,
  ]);
  for (const ap of adminsPrincipals) {
    if (ap.status === 'Active' && isValidGmailAddress(ap.loginGmail)) {
      set.add(normalizeGmail(ap.loginGmail));
    }
  }
  for (const t of managedTeachers) {
    if (isValidGmailAddress(t.loginGmail)) {
      set.add(normalizeGmail(t.loginGmail));
    }
  }
  return Array.from(set).slice(0, 25);
}

function findPrincipalGmailForSchool(
  schoolId: string,
  adminsPrincipals: AdminPrincipalRecord[]
): string {
  const principal = adminsPrincipals.find(
    (a) =>
      a.role === 'Principal / HM' &&
      a.status === 'Active' &&
      a.assignedSchoolIds.includes(schoolId) &&
      isValidGmailAddress(a.loginGmail)
  );
  return principal ? normalizeGmail(principal.loginGmail) : '';
}

// ---------------------------------------------------------
// Payload Formatters (Strict Blueprint Synchronicity)
// ---------------------------------------------------------
export function formatSchoolDoc(
  school: ManagedSchool,
  adminsPrincipals: AdminPrincipalRecord[],
  managedTeachers: ManagedTeacherAssignment[]
) {
  const id = toFirestoreDocId(school.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      name: clampString(school.name, 160) || 'School',
      emisCode: clampString(school.emisCode, 32) || '00000000',
      schoolCode: clampString(school.schoolCode, 32) || 'SCH-01',
      boardCode: clampString(school.boardCode, 32),
      district: clampString(school.district, 80),
      tehsil: clampString(school.tehsil, 80),
      unionCouncil: clampString(school.unionCouncil, 80),
      academicYear: clampString(school.academicYear, 32),
      established: clampString(school.established, 16),
      shift: clampString(school.shift, 80),
      crestImageUrl: clampString(school.crestImageUrl, 1024),
      campusImageUrl: clampString(school.campusImageUrl, 1024),
      status: school.status,
      principalId: school.principalId ? clampString(school.principalId, 128) : undefined,
      principalGmail: findPrincipalGmailForSchool(school.id, adminsPrincipals) || undefined,
      authorizedGmails: buildAuthorizedGmailsForSchool(school.id, adminsPrincipals, managedTeachers),
      studentCount: Number(school.studentCount) || 0,
      teacherCount: Number(school.teacherCount) || 0,
      attendancePct: Number(school.attendancePct) || 0,
      nsbBalance: Number(school.nsbBalance) || 0,
      feeCollected: Number(school.feeCollected) || 0,
      certificatesIssued: Number(school.certificatesIssued) || 0,
    }),
  };
}

export function formatAdminPrincipalDoc(rec: AdminPrincipalRecord) {
  const id = toFirestoreDocId(rec.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      name: clampString(rec.name, 120) || 'Admin',
      role: rec.role,
      bps: clampString(rec.bps, 24) || 'BPS-18',
      empId: clampString(rec.empId, 32) || 'EMP-000',
      cnic: clampString(rec.cnic, 32),
      email: clampString(rec.email, 160),
      loginGmail: normalizeGmail(rec.loginGmail || ''),
      phone: clampString(rec.phone, 32),
      assignedSchoolIds: (rec.assignedSchoolIds || []).slice(0, 20),
      status: rec.status,
    }),
  };
}

export function formatTeacherDoc(
  rec: ManagedTeacherAssignment,
  adminsPrincipals: AdminPrincipalRecord[]
) {
  const id = toFirestoreDocId(rec.id);
  const schoolId = toFirestoreDocId(rec.schoolId);
  return {
    docId: id,
    data: stripUndefined({
      id,
      empId: clampString(rec.empId, 32) || 'EMP-000',
      name: clampString(rec.name, 120) || 'Teacher',
      designation: clampString(rec.designation, 80) || 'SST',
      bps: clampString(rec.bps, 24) || 'BPS-16',
      cnic: clampString(rec.cnic, 32),
      loginGmail: normalizeGmail(rec.loginGmail || ''),
      principalGmail: findPrincipalGmailForSchool(schoolId, adminsPrincipals) || undefined,
      schoolId,
      classId: clampString(rec.classId, 32) || '8-A',
      assignedClassIds: (rec.assignedClassIds || [rec.classId]).slice(0, 15),
      section: clampString(rec.section, 40),
      subject: clampString(rec.subject, 80) || 'General',
      status: rec.status,
      history: (rec.history || []).slice(0, 30),
    }),
  };
}

export function formatRbacDoc(
  item: RbacPermissionMatrixItem,
  adminsPrincipals: AdminPrincipalRecord[],
  managedTeachers: ManagedTeacherAssignment[]
) {
  const id = toFirestoreDocId(item.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      capability: clampString(item.capability, 160) || 'Capability',
      module: clampString(item.module, 80) || 'Module',
      superAdmin: Boolean(item.superAdmin),
      headmaster: Boolean(item.headmaster),
      teacher: Boolean(item.teacher),
      authorizedGmails: buildAllNetworkGmails(adminsPrincipals, managedTeachers),
    }),
  };
}

export function formatStudentDoc(
  student: Student,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(student.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      rollNo: clampString(student.rollNo, 24) || '001',
      admissionNo: clampString(student.admissionNo, 48) || 'ADM-001',
      name: clampString(student.name, 120) || 'Student',
      fatherName: clampString(student.fatherName, 120) || 'Guardian',
      fatherCnic: clampString(student.fatherCnic, 32),
      fatherOccupation: clampString(student.fatherOccupation, 80),
      bForm: clampString(student.bForm, 32),
      dob: clampString(student.dob, 32),
      gender: student.gender,
      bloodGroup: clampString(student.bloodGroup, 12),
      address: clampString(student.address, 240),
      previousSchool: clampString(student.previousSchool, 160),
      classId: clampString(student.classId, 32) || '8-A',
      guardianPhone: clampString(student.guardianPhone, 32),
      historicalAttendancePct: Number(student.historicalAttendancePct) || 0,
      previousTermAvg: Number(student.previousTermAvg) || 0,
      photoUrl: clampPhotoUrl(student.photoUrl),
      photoCompliant: Boolean(student.photoCompliant),
    }),
  };
}

export function formatAdmissionFormDoc(
  form: AdmissionFormRecord,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(form.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      registrationNo: clampString(form.registrationNo, 40) || 'REG-2026-0001',
      schoolEnrolmentNo: clampString(form.schoolEnrolmentNo, 48) || 'ENR-2026-0001',
      admissionDate: clampString(form.admissionDate, 32),
      studentName: clampString(form.studentName, 120) || 'Student',
      fatherName: clampString(form.fatherName, 120) || 'Father',
      dob: clampString(form.dob, 32),
      bForm: clampString(form.bForm, 32),
      fatherCnic: clampString(form.fatherCnic, 32),
      caste: clampString(form.caste, 60),
      homeAddress: clampString(form.homeAddress, 240),
      whatsappNumber: clampString(form.whatsappNumber, 32),
      classLevel: form.classLevel,
      section: clampString(form.section, 16),
      subjects: (form.subjects || []).slice(0, 20),
      specialGroup: clampString(form.specialGroup, 40),
      electiveSubjects: (form.electiveSubjects || []).slice(0, 15),
      photoUrl: clampPhotoUrl(form.photoUrl),
      previousSchool: clampString(form.previousSchool, 160),
      schoolEmisCode: clampString(form.schoolEmisCode, 32) || '35210042',
      savedAt: clampString(form.savedAt, 40),
    }),
  };
}

export function formatAttendanceDoc(
  key: string,
  rec: AttendanceDayRecord,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(key);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      date: clampString(rec.date, 24) || '2026-11-26',
      classId: clampString(rec.classId, 32) || '8-A',
      submittedAt: rec.submittedAt === null ? null : clampString(rec.submittedAt, 40),
      statuses: rec.statuses || {},
    }),
  };
}

export function formatExamLedgerDoc(
  key: string,
  rec: ExamLedger,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(key);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      examId: clampString(rec.examId, 48) || 'midterm-2026',
      classId: clampString(rec.classId, 32) || '8-A',
      submittedAt: rec.submittedAt === null ? null : clampString(rec.submittedAt, 64),
      marks: rec.marks || {},
    }),
  };
}

export function formatTimetableDoc(
  slot: TimetableSlot,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(slot.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      day: slot.day,
      classId: clampString(slot.classId, 32) || '8-A',
      period: Number(slot.period) || 1,
      time: clampString(slot.time, 40),
      subject: clampString(slot.subject, 80) || 'Subject',
      teacherName: clampString(slot.teacherName, 120) || 'Teacher',
      teacherEmpId: clampString(slot.teacherEmpId, 32),
      room: clampString(slot.room, 48) || 'Room 1',
      slotType: slot.slotType,
    }),
  };
}

export function formatInventoryDoc(
  item: InventoryItem,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(item.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      assetCode: clampString(item.assetCode, 48) || 'AST-001',
      name: clampString(item.name, 160) || 'Asset',
      category: item.category,
      location: clampString(item.location, 120),
      quantity: Math.max(0, Number(item.quantity) || 0),
      unit: clampString(item.unit, 32),
      unitRate: typeof item.unitRate === 'number' ? item.unitRate : undefined,
      safetyMin: typeof item.safetyMin === 'number' ? item.safetyMin : undefined,
      budgetHead: clampString(item.budgetHead, 80),
      condition: item.condition,
      lastAudited: clampString(item.lastAudited, 32),
      nsbVoucherRef: clampString(item.nsbVoucherRef, 64),
    }),
  };
}

export function formatCertificateDoc(
  cert: CertificateRecord,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(cert.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      serialNo: clampString(cert.serialNo, 48) || 'CRT-2026-001',
      type: cert.type,
      studentName: clampString(cert.studentName, 120) || 'Student',
      fatherName: clampString(cert.fatherName, 120),
      rollNo: clampString(cert.rollNo, 24),
      classLabel: clampString(cert.classLabel, 32),
      bForm: clampString(cert.bForm, 32),
      issueDate: clampString(cert.issueDate, 32),
      reason: clampString(cert.reason, 200),
      conduct: clampString(cert.conduct, 80),
      studentStatusAfter: cert.studentStatusAfter,
    }),
  };
}

export function formatFeeDoc(
  fee: FeeRecord,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(fee.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      receiptNo: clampString(fee.receiptNo, 48) || 'RCP-2026',
      studentId: clampString(fee.studentId, 64),
      studentName: clampString(fee.studentName, 120) || 'Student',
      fatherName: clampString(fee.fatherName, 120),
      rollNo: clampString(fee.rollNo, 24),
      classLabel: clampString(fee.classLabel, 32),
      bForm: clampString(fee.bForm, 32),
      amount: Math.max(0, Number(fee.amount) || 0),
      status: fee.status,
      paymentMode: clampString(fee.paymentMode, 48),
      date: clampString(fee.date, 32),
    }),
  };
}

export function formatNsbVoucherDoc(
  voucher: NsbVoucher,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(voucher.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      type: voucher.type,
      title: clampString(voucher.title, 160) || 'Voucher',
      description: clampString(voucher.description, 240),
      vendorOrSource: clampString(voucher.vendorOrSource, 160),
      amount: Math.max(0, Number(voucher.amount) || 0),
      date: clampString(voucher.date, 32),
      signedBy: clampString(voucher.signedBy, 120),
      category: clampString(voucher.category, 80) || 'General',
    }),
  };
}

export function formatTransferDoc(
  tr: TransferRecord,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(tr.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      category: tr.category,
      personName: clampString(tr.personName, 120) || 'Person',
      identifier: clampString(tr.identifier, 64),
      subLabel: clampString(tr.subLabel, 120),
      direction: tr.direction,
      institution: clampString(tr.institution, 160),
      reason: clampString(tr.reason, 200),
      ruleStatus: clampString(tr.ruleStatus, 80),
      orderOrSlcNo: clampString(tr.orderOrSlcNo, 64),
      effectiveDate: clampString(tr.effectiveDate, 32),
    }),
  };
}

export function formatLeaveRequestDoc(
  lv: LeaveRequest,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(lv.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      applicantName: clampString(lv.applicantName, 120) || 'Faculty',
      applicantEmpId: clampString(lv.applicantEmpId, 32) || 'EMP-000',
      applicantBps: clampString(lv.applicantBps, 24),
      designation: clampString(lv.designation, 80),
      leaveType: lv.leaveType,
      fromDate: clampString(lv.fromDate, 32),
      toDate: clampString(lv.toDate, 32),
      days: Number(lv.days) || 1,
      reason: clampString(lv.reason, 240),
      substitute: clampString(lv.substitute, 120),
      attachment: clampString(lv.attachment, 240),
      status: lv.status,
      reviewedBy: clampString(lv.reviewedBy, 120),
      reviewedAt: clampString(lv.reviewedAt, 48),
    }),
  };
}

export function formatAuditLogDoc(
  entry: AuditLogEntry,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(entry.id);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      timestamp: clampString(entry.timestamp, 48) || '2026-11-26',
      actorName: clampString(entry.actorName, 120) || 'Actor',
      actorRole: clampString(entry.actorRole, 120),
      emisCode: clampString(entry.emisCode, 32),
      actionType: clampString(entry.actionType, 48) || 'ACTION',
      targetEntity: clampString(entry.targetEntity, 160) || 'Target',
      transition: clampString(entry.transition, 240) || 'Updated',
      workstation: clampString(entry.workstation, 80),
      hash: clampString(entry.hash, 64) || '0000...0000',
    }),
  };
}

export function formatAppSettingDoc(
  session: AcademicSessionState,
  gazettePublished: boolean,
  schoolId: string,
  authorizedGmails: string[]
) {
  const id = toFirestoreDocId(`setting-${schoolId}`);
  return {
    docId: id,
    data: stripUndefined({
      id,
      schoolId: toFirestoreDocId(schoolId),
      authorizedGmails,
      activeYear: clampString(session.activeYear, 32) || 'AY 2025–26',
      status: session.status,
      gazettePublished: Boolean(gazettePublished),
      elapsedDays: Number(session.elapsedDays) || 112,
      totalDays: Number(session.totalDays) || 165,
    }),
  };
}

// ---------------------------------------------------------
// Upsert / Delete Wrappers with handleFirestoreError
// ---------------------------------------------------------
export async function upsertFirestoreDoc(
  collectionName: string,
  docId: string,
  payload: Record<string, unknown>,
  appendOnly = false
): Promise<void> {
  if (!db) return;
  const safeId = toFirestoreDocId(docId);
  const path = `${collectionName}/${safeId}`;
  const ref = doc(db, collectionName, safeId);
  const cacheKey = docCacheKey(collectionName, safeId);

  try {
    let exists = createdAtCache.has(cacheKey);
    if (!exists) {
      try {
        const snap = await getDoc(ref);
        exists = snap.exists();
        if (exists) {
          createdAtCache.set(cacheKey, snap.data()?.createdAt ?? true);
        }
      } catch {
        // Proceed with create path if document doesn't exist
      }
    }

    if (appendOnly) {
      if (exists) return;
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
      createdAtCache.set(cacheKey, true);
      return;
    }

    if (exists) {
      const updatePayload: Record<string, unknown> = { ...payload };
      delete updatePayload.id;
      delete updatePayload.schoolId;
      delete updatePayload.createdAt;
      updatePayload.updatedAt = serverTimestamp();
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdAtCache.set(cacheKey, true);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFirestoreDoc(collectionName: string, docId: string): Promise<void> {
  if (!db) return;
  const safeId = toFirestoreDocId(docId);
  const path = `${collectionName}/${safeId}`;
  try {
    await deleteDoc(doc(db, collectionName, safeId));
    createdAtCache.delete(docCacheKey(collectionName, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------
// Initial Seed Helper (Runs when Super Admin connects & DB is empty)
// ---------------------------------------------------------
export interface InitialSeedBundle {
  schools: ManagedSchool[];
  adminsPrincipals: AdminPrincipalRecord[];
  managedTeachers: ManagedTeacherAssignment[];
  rbacMatrix: RbacPermissionMatrixItem[];
  students: Student[];
  savedAdmissions: AdmissionFormRecord[];
  attendanceRecords: Record<string, AttendanceDayRecord>;
  examLedgers: Record<string, ExamLedger>;
  timetableSlots: TimetableSlot[];
  inventory: InventoryItem[];
  certificates: CertificateRecord[];
  fees: FeeRecord[];
  nsbVouchers: NsbVoucher[];
  transfers: TransferRecord[];
  leaveRequests: LeaveRequest[];
  auditLogs: AuditLogEntry[];
  academicSession: AcademicSessionState;
  gazettePublished: boolean;
}

export async function seedInitialFirestoreDataIfEmpty(
  userEmail: string,
  bundle: InitialSeedBundle
): Promise<boolean> {
  if (!db || !isBootstrappedSuperAdminEmail(userEmail)) return false;

  try {
    const schoolsSnap = await getDocs(collection(db, 'schools'));
    if (!schoolsSnap.empty) {
      return false;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'schools');
  }

  const defaultSchoolId = bundle.schools[0]?.id || 'sch-ghs-1';
  const defaultAuthorizedGmails = buildAuthorizedGmailsForSchool(
    defaultSchoolId,
    bundle.adminsPrincipals,
    bundle.managedTeachers
  );

  type BatchOp = { col: string; id: string; data: Record<string, unknown>; appendOnly?: boolean };
  const ops: BatchOp[] = [];

  for (const s of bundle.schools) {
    const f = formatSchoolDoc(s, bundle.adminsPrincipals, bundle.managedTeachers);
    ops.push({ col: 'schools', id: f.docId, data: f.data });
  }
  for (const ap of bundle.adminsPrincipals) {
    const f = formatAdminPrincipalDoc(ap);
    ops.push({ col: 'adminsPrincipals', id: f.docId, data: f.data });
  }
  for (const t of bundle.managedTeachers) {
    const f = formatTeacherDoc(t, bundle.adminsPrincipals);
    ops.push({ col: 'teachers', id: f.docId, data: f.data });
  }
  for (const r of bundle.rbacMatrix) {
    const f = formatRbacDoc(r, bundle.adminsPrincipals, bundle.managedTeachers);
    ops.push({ col: 'rbacPolicies', id: f.docId, data: f.data });
  }
  for (const st of bundle.students) {
    const f = formatStudentDoc(st, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'students', id: f.docId, data: f.data });
  }
  for (const adm of bundle.savedAdmissions) {
    const f = formatAdmissionFormDoc(adm, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'admissionForms', id: f.docId, data: f.data });
  }
  for (const [key, att] of Object.entries(bundle.attendanceRecords)) {
    const f = formatAttendanceDoc(key, att, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'attendanceRecords', id: f.docId, data: f.data });
  }
  for (const [key, led] of Object.entries(bundle.examLedgers)) {
    const f = formatExamLedgerDoc(key, led, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'examLedgers', id: f.docId, data: f.data });
  }
  for (const sl of bundle.timetableSlots) {
    const f = formatTimetableDoc(sl, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'timetableSlots', id: f.docId, data: f.data });
  }
  for (const inv of bundle.inventory) {
    const f = formatInventoryDoc(inv, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'inventoryItems', id: f.docId, data: f.data });
  }
  for (const cert of bundle.certificates) {
    const f = formatCertificateDoc(cert, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'certificates', id: f.docId, data: f.data });
  }
  for (const fee of bundle.fees) {
    const f = formatFeeDoc(fee, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'feeRecords', id: f.docId, data: f.data });
  }
  for (const v of bundle.nsbVouchers) {
    const f = formatNsbVoucherDoc(v, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'nsbVouchers', id: f.docId, data: f.data });
  }
  for (const tr of bundle.transfers) {
    const f = formatTransferDoc(tr, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'transfers', id: f.docId, data: f.data });
  }
  for (const lv of bundle.leaveRequests) {
    const f = formatLeaveRequestDoc(lv, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'leaveRequests', id: f.docId, data: f.data });
  }
  for (const aud of bundle.auditLogs) {
    const f = formatAuditLogDoc(aud, defaultSchoolId, defaultAuthorizedGmails);
    ops.push({ col: 'auditLogs', id: f.docId, data: f.data, appendOnly: true });
  }
  const settingFmt = formatAppSettingDoc(
    bundle.academicSession,
    bundle.gazettePublished,
    defaultSchoolId,
    defaultAuthorizedGmails
  );
  ops.push({ col: 'appSettings', id: settingFmt.docId, data: settingFmt.data });

  // Commit in chunks <= 350 operations (schools is in batch 0 so existsAfter/exists works)
  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(db, op.col, op.id);
      batch.set(
        ref,
        op.appendOnly
          ? { ...op.data, createdAt: serverTimestamp() }
          : { ...op.data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
      );
      createdAtCache.set(docCacheKey(op.col, op.id), true);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `seed-batch-${i}`);
    }
  }
  return true;
}

// ---------------------------------------------------------
// Real-Time Firestore Subscriptions
// ---------------------------------------------------------
export interface FirestoreSyncCallbacks {
  onSchools: (items: ManagedSchool[]) => void;
  onAdminsPrincipals: (items: AdminPrincipalRecord[]) => void;
  onTeachers: (items: ManagedTeacherAssignment[]) => void;
  onRbac: (items: RbacPermissionMatrixItem[]) => void;
  onStudents: (items: Student[]) => void;
  onAdmissions: (items: AdmissionFormRecord[]) => void;
  onAttendance: (items: Record<string, AttendanceDayRecord>) => void;
  onExamLedgers: (items: Record<string, ExamLedger>) => void;
  onTimetable: (items: TimetableSlot[]) => void;
  onInventory: (items: InventoryItem[]) => void;
  onCertificates: (items: CertificateRecord[]) => void;
  onFees: (items: FeeRecord[]) => void;
  onNsbVouchers: (items: NsbVoucher[]) => void;
  onTransfers: (items: TransferRecord[]) => void;
  onLeaves: (items: LeaveRequest[]) => void;
  onAuditLogs: (items: AuditLogEntry[]) => void;
  onAppSettings: (session: AcademicSessionState, gazettePublished: boolean) => void;
}

function stripFirestoreMeta<T>(raw: Record<string, unknown>): T {
  const copy = { ...raw };
  delete copy.createdAt;
  delete copy.updatedAt;
  delete copy.authorizedGmails;
  delete copy.schoolId;
  delete copy.principalGmail;
  return copy as T;
}

export function subscribeTaleemCollections(
  userEmail: string,
  role: UserRole,
  callbacks: FirestoreSyncCallbacks
): () => void {
  if (!db) return () => {};

  const normEmail = normalizeGmail(userEmail);
  const isSuper = isBootstrappedSuperAdminEmail(normEmail);
  const unsubs: Unsubscribe[] = [];

  const campusQuery = (colName: string) =>
    isSuper
      ? collection(db!, colName)
      : query(collection(db!, colName), where('authorizedGmails', 'array-contains', normEmail));

  const subscribeCol = <T>(
    colName: string,
    q: ReturnType<typeof campusQuery>,
    onData: (items: T[], rawDocs: Record<string, unknown>[]) => void
  ) => {
    let receivedNonEmpty = false;
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (snap.empty && !receivedNonEmpty) return;
        if (!snap.empty) receivedNonEmpty = true;
        const rawDocs: Record<string, unknown>[] = [];
        const items: T[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          createdAtCache.set(docCacheKey(colName, docSnap.id), d.createdAt ?? true);
          rawDocs.push(d);
          items.push(stripFirestoreMeta<T>(d));
        });
        onData(items, rawDocs);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, colName);
      }
    );
    unsubs.push(unsub);
  };

  subscribeCol<ManagedSchool>('schools', campusQuery('schools'), (items) => {
    callbacks.onSchools(items);
  });

  const adminsQ = isSuper
    ? collection(db, 'adminsPrincipals')
    : query(collection(db, 'adminsPrincipals'), where('loginGmail', '==', normEmail));
  subscribeCol<AdminPrincipalRecord>('adminsPrincipals', adminsQ, (items) => {
    callbacks.onAdminsPrincipals(items);
  });

  if (isSuper) {
    subscribeCol<ManagedTeacherAssignment>('teachers', collection(db, 'teachers'), (items) => {
      callbacks.onTeachers(items);
    });
  } else if (role === 'headmaster') {
    subscribeCol<ManagedTeacherAssignment>(
      'teachers',
      query(collection(db, 'teachers'), where('principalGmail', '==', normEmail)),
      (items) => callbacks.onTeachers(items)
    );
  } else if (role === 'teacher') {
    subscribeCol<ManagedTeacherAssignment>(
      'teachers',
      query(collection(db, 'teachers'), where('loginGmail', '==', normEmail)),
      (items) => callbacks.onTeachers(items)
    );
  }

  subscribeCol<RbacPermissionMatrixItem>('rbacPolicies', campusQuery('rbacPolicies'), (items) => {
    callbacks.onRbac(items);
  });

  subscribeCol<Student>('students', campusQuery('students'), (items) => {
    callbacks.onStudents(items);
  });

  subscribeCol<AdmissionFormRecord>('admissionForms', campusQuery('admissionForms'), (items) => {
    callbacks.onAdmissions(items);
  });

  subscribeCol<AttendanceDayRecord>('attendanceRecords', campusQuery('attendanceRecords'), (items) => {
    const map: Record<string, AttendanceDayRecord> = {};
    for (const item of items) {
      map[`${item.date}::${item.classId}`] = item;
    }
    callbacks.onAttendance(map);
  });

  subscribeCol<ExamLedger>('examLedgers', campusQuery('examLedgers'), (items) => {
    const map: Record<string, ExamLedger> = {};
    for (const item of items) {
      map[`${item.examId}::${item.classId}`] = item;
    }
    callbacks.onExamLedgers(map);
  });

  subscribeCol<TimetableSlot>('timetableSlots', campusQuery('timetableSlots'), (items) => {
    callbacks.onTimetable(items);
  });

  subscribeCol<InventoryItem>('inventoryItems', campusQuery('inventoryItems'), (items) => {
    callbacks.onInventory(items);
  });

  subscribeCol<CertificateRecord>('certificates', campusQuery('certificates'), (items) => {
    callbacks.onCertificates(items);
  });

  subscribeCol<FeeRecord>('feeRecords', campusQuery('feeRecords'), (items) => {
    callbacks.onFees(items);
  });

  subscribeCol<NsbVoucher>('nsbVouchers', campusQuery('nsbVouchers'), (items) => {
    callbacks.onNsbVouchers(items);
  });

  subscribeCol<TransferRecord>('transfers', campusQuery('transfers'), (items) => {
    callbacks.onTransfers(items);
  });

  subscribeCol<LeaveRequest>('leaveRequests', campusQuery('leaveRequests'), (items) => {
    callbacks.onLeaves(items);
  });

  subscribeCol<AuditLogEntry>('auditLogs', campusQuery('auditLogs'), (items) => {
    const sorted = [...items].sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
    callbacks.onAuditLogs(sorted);
  });

  subscribeCol<Record<string, unknown>>('appSettings', campusQuery('appSettings'), (_, rawDocs) => {
    const first = rawDocs[0];
    if (!first) return;
    callbacks.onAppSettings(
      {
        activeYear: typeof first.activeYear === 'string' ? first.activeYear : 'AY 2025–26',
        status: first.status === 'Locked' ? 'Locked' : 'Open',
        elapsedDays: typeof first.elapsedDays === 'number' ? first.elapsedDays : 112,
        totalDays: typeof first.totalDays === 'number' ? first.totalDays : 165,
      },
      Boolean(first.gazettePublished)
    );
  });

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

export async function lookupAuthorizedRoleBindingInFirestore(
  role: UserRole,
  gmail: string
): Promise<{
  adminPrincipal?: AdminPrincipalRecord;
  teacher?: ManagedTeacherAssignment;
  school?: ManagedSchool;
}> {
  if (!db) return {};
  const norm = normalizeGmail(gmail);
  try {
    if (role === 'admin' || role === 'headmaster') {
      const snap = await getDocs(
        query(collection(db, 'adminsPrincipals'), where('loginGmail', '==', norm))
      );
      if (!snap.empty) {
        const rec = stripFirestoreMeta<AdminPrincipalRecord>(
          snap.docs[0].data() as Record<string, unknown>
        );
        let school: ManagedSchool | undefined;
        if (rec.assignedSchoolIds?.[0]) {
          const schSnap = await getDoc(doc(db, 'schools', toFirestoreDocId(rec.assignedSchoolIds[0])));
          if (schSnap.exists()) {
            school = stripFirestoreMeta<ManagedSchool>(schSnap.data() as Record<string, unknown>);
          }
        }
        return { adminPrincipal: rec, school };
      }
    } else if (role === 'teacher') {
      const snap = await getDocs(query(collection(db, 'teachers'), where('loginGmail', '==', norm)));
      if (!snap.empty) {
        const rec = stripFirestoreMeta<ManagedTeacherAssignment>(
          snap.docs[0].data() as Record<string, unknown>
        );
        let school: ManagedSchool | undefined;
        if (rec.schoolId) {
          const schSnap = await getDoc(doc(db, 'schools', toFirestoreDocId(rec.schoolId)));
          if (schSnap.exists()) {
            school = stripFirestoreMeta<ManagedSchool>(schSnap.data() as Record<string, unknown>);
          }
        }
        return { teacher: rec, school };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, role === 'teacher' ? 'teachers' : 'adminsPrincipals');
  }
  return {};
}

export async function syncSchoolAccessList(
  school: ManagedSchool,
  adminsPrincipals: AdminPrincipalRecord[],
  managedTeachers: ManagedTeacherAssignment[]
): Promise<void> {
  const fmt = formatSchoolDoc(school, adminsPrincipals, managedTeachers);
  await upsertFirestoreDoc('schools', fmt.docId, fmt.data);
}

const SCHOOL_SCOPED_COLLECTIONS = [
  'teachers',
  'students',
  'admissionForms',
  'attendanceRecords',
  'examLedgers',
  'timetableSlots',
  'inventoryItems',
  'certificates',
  'feeRecords',
  'nsbVouchers',
  'transfers',
  'leaveRequests',
  'appSettings',
] as const;

const RESETTABLE_OPERATIONAL_COLLECTIONS = [
  'admissionForms',
  'attendanceRecords',
  'examLedgers',
  'inventoryItems',
  'certificates',
  'feeRecords',
  'nsbVouchers',
  'transfers',
  'leaveRequests',
  'appSettings',
] as const;

export async function deleteSchoolScopedFirestoreData(schoolId: string): Promise<void> {
  if (!db) return;
  const safeSchoolId = toFirestoreDocId(schoolId);
  const refsToDelete: { col: string; id: string }[] = [];

  for (const colName of SCHOOL_SCOPED_COLLECTIONS) {
    try {
      const snap = await getDocs(
        query(collection(db, colName), where('schoolId', '==', safeSchoolId))
      );
      snap.forEach((d) => refsToDelete.push({ col: colName, id: d.id }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  }

  refsToDelete.push({ col: 'schools', id: safeSchoolId });

  const CHUNK_SIZE = 350;
  for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
    const chunk = refsToDelete.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.delete(doc(db, item.col, item.id));
      createdAtCache.delete(docCacheKey(item.col, item.id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `delete-school-${safeSchoolId}-${i}`);
    }
  }
}

export async function resetSchoolScopedFirestoreData(
  school: ManagedSchool,
  adminsPrincipals: AdminPrincipalRecord[],
  managedTeachers: ManagedTeacherAssignment[],
  mode: 'clean' | 'baseline',
  baselineData?: {
    students: Student[];
    savedAdmissions: AdmissionFormRecord[];
    attendanceRecords: Record<string, AttendanceDayRecord>;
    examLedgers: Record<string, ExamLedger>;
    timetableSlots: TimetableSlot[];
    inventory: InventoryItem[];
    certificates: CertificateRecord[];
    fees: FeeRecord[];
    nsbVouchers: NsbVoucher[];
    transfers: TransferRecord[];
    leaveRequests: LeaveRequest[];
    academicSession: AcademicSessionState;
    gazettePublished: boolean;
  }
): Promise<void> {
  if (!db) return;
  const safeSchoolId = toFirestoreDocId(school.id);
  const authorizedGmails = buildAuthorizedGmailsForSchool(
    safeSchoolId,
    adminsPrincipals,
    managedTeachers
  );

  // 1. Delete stale operational docs scoped to this school
  const colsToClear =
    mode === 'baseline'
      ? [...RESETTABLE_OPERATIONAL_COLLECTIONS, 'students', 'timetableSlots']
      : [...RESETTABLE_OPERATIONAL_COLLECTIONS];

  const refsToDelete: { col: string; id: string }[] = [];
  for (const colName of colsToClear) {
    try {
      const snap = await getDocs(
        query(collection(db, colName), where('schoolId', '==', safeSchoolId))
      );
      snap.forEach((d) => refsToDelete.push({ col: colName, id: d.id }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  }

  const CHUNK_SIZE = 350;
  for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
    const chunk = refsToDelete.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.delete(doc(db, item.col, item.id));
      createdAtCache.delete(docCacheKey(item.col, item.id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reset-clear-${safeSchoolId}-${i}`);
    }
  }

  // 2. Update school summary & timestamps
  await syncSchoolAccessList(school, adminsPrincipals, managedTeachers);

  // 3. If baseline mode with seed data, write restored baseline docs; otherwise write clean appSettings
  if (mode === 'baseline' && baselineData) {
    type BatchOp = { col: string; id: string; data: Record<string, unknown> };
    const ops: BatchOp[] = [];
    for (const st of baselineData.students) {
      const f = formatStudentDoc(st, safeSchoolId, authorizedGmails);
      ops.push({ col: 'students', id: f.docId, data: f.data });
    }
    for (const adm of baselineData.savedAdmissions) {
      const f = formatAdmissionFormDoc(adm, safeSchoolId, authorizedGmails);
      ops.push({ col: 'admissionForms', id: f.docId, data: f.data });
    }
    for (const [key, att] of Object.entries(baselineData.attendanceRecords)) {
      const f = formatAttendanceDoc(key, att, safeSchoolId, authorizedGmails);
      ops.push({ col: 'attendanceRecords', id: f.docId, data: f.data });
    }
    for (const [key, led] of Object.entries(baselineData.examLedgers)) {
      const f = formatExamLedgerDoc(key, led, safeSchoolId, authorizedGmails);
      ops.push({ col: 'examLedgers', id: f.docId, data: f.data });
    }
    for (const sl of baselineData.timetableSlots) {
      const f = formatTimetableDoc(sl, safeSchoolId, authorizedGmails);
      ops.push({ col: 'timetableSlots', id: f.docId, data: f.data });
    }
    for (const inv of baselineData.inventory) {
      const f = formatInventoryDoc(inv, safeSchoolId, authorizedGmails);
      ops.push({ col: 'inventoryItems', id: f.docId, data: f.data });
    }
    for (const cert of baselineData.certificates) {
      const f = formatCertificateDoc(cert, safeSchoolId, authorizedGmails);
      ops.push({ col: 'certificates', id: f.docId, data: f.data });
    }
    for (const fee of baselineData.fees) {
      const f = formatFeeDoc(fee, safeSchoolId, authorizedGmails);
      ops.push({ col: 'feeRecords', id: f.docId, data: f.data });
    }
    for (const v of baselineData.nsbVouchers) {
      const f = formatNsbVoucherDoc(v, safeSchoolId, authorizedGmails);
      ops.push({ col: 'nsbVouchers', id: f.docId, data: f.data });
    }
    for (const tr of baselineData.transfers) {
      const f = formatTransferDoc(tr, safeSchoolId, authorizedGmails);
      ops.push({ col: 'transfers', id: f.docId, data: f.data });
    }
    for (const lv of baselineData.leaveRequests) {
      const f = formatLeaveRequestDoc(lv, safeSchoolId, authorizedGmails);
      ops.push({ col: 'leaveRequests', id: f.docId, data: f.data });
    }
    const settingFmt = formatAppSettingDoc(
      baselineData.academicSession,
      baselineData.gazettePublished,
      safeSchoolId,
      authorizedGmails
    );
    ops.push({ col: 'appSettings', id: settingFmt.docId, data: settingFmt.data });

    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, op.col, op.id);
        batch.set(ref, { ...op.data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        createdAtCache.set(docCacheKey(op.col, op.id), true);
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `reset-baseline-${safeSchoolId}-${i}`);
      }
    }
  } else {
    const cleanSetting = formatAppSettingDoc(
      {
        activeYear: school.academicYear || 'AY 2025–26',
        status: 'Open',
        elapsedDays: 0,
        totalDays: 165,
      },
      false,
      safeSchoolId,
      authorizedGmails
    );
    await upsertFirestoreDoc('appSettings', cleanSetting.docId, cleanSetting.data);
  }
}


export type TabId =
  | 'dashboard'
  | 'classes'
  | 'attendance'
  | 'marks'
  | 'profile'
  | 'timetable'
  | 'gazette'
  | 'finance'
  | 'id-cards'
  | 'compliance'
  | 'leave-audit'
  | 'inventory'
  | 'attendance-register'
  | 'super-admin'
  | 'admin'
  | 'admission-form';

export type UserRole = 'super-admin' | 'admin' | 'headmaster' | 'teacher';

export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface SchoolContext {
  name: string;
  emisCode: string;
  schoolCode: string;
  boardCode: string;
  district: string;
  tehsil: string;
  unionCouncil: string;
  academicYear: string;
  established: string;
  shift: string;
  crestImageUrl: string;
  campusImageUrl: string;
}

export interface TeacherProfile {
  name: string;
  designation: string;
  bps: string;
  employeeId: string;
  personnelNumber: string;
  cnic: string;
  schoolName: string;
  emisCode: string;
  district: string;
  tehsil: string;
  qualification: string;
  joiningDate: string;
  phone: string;
  email: string;
  bloodGroup: string;
  casualLeaveUsed: number;
  casualLeaveTotal: number;
  medicalLeaveUsed: number;
  medicalLeaveTotal: number;
  earnedLeaveBalance: number;
  biometricStatus: string;
  photoUrl: string;
}

export interface ClassSection {
  id: string;
  grade: string;
  section: string;
  subject: string;
  room: string;
  scheduleTime: string;
  periodNumber: number;
  maxMarks: number;
  passMarks: number;
}

export interface Student {
  id: string;
  rollNo: string;
  admissionNo: string;
  name: string;
  fatherName: string;
  fatherCnic: string;
  fatherOccupation: string;
  bForm: string;
  dob: string;
  gender: 'M' | 'F';
  bloodGroup: string;
  address: string;
  previousSchool: string;
  classId: string;
  guardianPhone: string;
  historicalAttendancePct: number;
  previousTermAvg: number;
  photoUrl?: string;
  photoCompliant: boolean;
}

export interface AttendanceDayRecord {
  date: string;
  classId: string;
  submittedAt: string | null;
  statuses: Record<string, AttendanceStatus>;
}

export interface ExamCycle {
  id: string;
  title: string;
  term: string;
  dateLabel: string;
  deadlineLabel: string;
}

export interface StudentMark {
  obtained: number | null;
  isAbsent: boolean;
}

export interface ExamLedger {
  examId: string;
  classId: string;
  submittedAt: string | null;
  marks: Record<string, StudentMark>;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  category: 'deadline' | 'attendance' | 'circular';
  read: boolean;
  targetTab?: TabId;
  targetClassId?: string;
}

export interface TeacherPreferences {
  attendanceCutoffAlert: boolean;
  marksDeadlineReminder: boolean;
  districtCircularsPush: boolean;
  autoAdvanceRollCall: boolean;
}

export interface TimetableSlot {
  id: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  classId: string;
  period: number;
  time: string;
  subject: string;
  teacherName: string;
  teacherEmpId: string;
  room: string;
  slotType: 'regular' | 'lab' | 'activity';
}

export interface NsbVoucher {
  id: string;
  type: 'inflow' | 'expenditure';
  title: string;
  description: string;
  vendorOrSource: string;
  amount: number;
  date: string;
  signedBy: string;
  category: string;
}

export interface FeeRecord {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  fatherName: string;
  rollNo: string;
  classLabel: string;
  bForm: string;
  amount: number;
  status: 'paid' | 'pending' | 'exempt';
  paymentMode: string;
  date: string;
}

export interface TransferRecord {
  id: string;
  category: 'student' | 'teacher';
  personName: string;
  identifier: string;
  subLabel: string;
  direction: 'Inward' | 'Outward' | 'Mutual';
  institution: string;
  reason: string;
  ruleStatus: string;
  orderOrSlcNo: string;
  effectiveDate: string;
}

export interface CertificateRecord {
  id: string;
  serialNo: string;
  type: 'SLC' | 'Character' | 'Bonafide' | 'Enrollment';
  studentName: string;
  fatherName: string;
  rollNo: string;
  classLabel: string;
  bForm: string;
  issueDate: string;
  reason: string;
  conduct: string;
  studentStatusAfter: 'LEFT' | 'ACTIVE';
}

export interface LeaveRequest {
  id: string;
  applicantName: string;
  applicantEmpId: string;
  applicantBps: string;
  designation: string;
  leaveType: 'Casual Leave' | 'Medical Leave' | 'Earned Leave' | 'Duty Leave';
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  substitute: string;
  attachment?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  emisCode: string;
  actionType:
    | 'FEE_RECEIPT_ISSUED'
    | 'LEAVE_APPROVED'
    | 'LEAVE_REJECTED'
    | 'MARKS_MODIFIED'
    | 'STUDENT_TRANSFERRED'
    | 'TIMETABLE_SLOT_LOCKED'
    | 'CERTIFICATE_ISSUED'
    | 'NSB_VOUCHER_RECORDED'
    | 'PHOTO_VERIFIED'
    | 'STOCK_VOUCHER_POSTED'
    | 'ACADEMIC_SESSION_UPDATED'
    | 'SCHOOL_CREATED'
    | 'SCHOOL_UPDATED'
    | 'SCHOOL_DELETED'
    | 'SCHOOL_RESET'
    | 'ADMIN_ASSIGNED'
    | 'PRINCIPAL_ASSIGNED'
    | 'TEACHER_TRANSFERRED'
    | 'RBAC_POLICY_UPDATED'
    | 'ADMISSION_FORM_SAVED'
    | 'PRINCIPAL_GMAIL_UPDATED'
    | 'STAFF_GMAIL_UPDATED';
  targetEntity: string;
  transition: string;
  workstation: string;
  hash: string;
}

export type StockTransactionMode = 'issue' | 'inflow' | 'return' | 'writeoff';

export interface InventoryItem {
  id: string;
  assetCode: string;
  name: string;
  category: 'Science Lab' | 'IT Lab' | 'Furniture' | 'Library & Stationery';
  location: string;
  quantity: number;
  unit?: string;
  unitRate?: number;
  safetyMin?: number;
  budgetHead?: string;
  condition: 'Operational' | 'Needs Repair' | 'Condemned';
  lastAudited: string;
  nsbVoucherRef?: string;
}

export interface AcademicSessionState {
  activeYear: string;
  status: 'Open' | 'Locked';
  elapsedDays: number;
  totalDays: number;
}

export interface ManagedSchool extends SchoolContext {
  id: string;
  status: 'Active' | 'Inactive' | 'Archived';
  principalId?: string;
  studentCount: number;
  teacherCount: number;
  attendancePct: number;
  nsbBalance: number;
  feeCollected: number;
  certificatesIssued: number;
}

export interface AdminPrincipalRecord {
  id: string;
  name: string;
  role: 'District Admin' | 'Principal / HM';
  bps: string;
  empId: string;
  cnic: string;
  email: string;
  loginGmail: string;
  phone: string;
  assignedSchoolIds: string[];
  status: 'Active' | 'Suspended';
}

export interface TeacherTransferHistoryEntry {
  date: string;
  fromSchoolName: string;
  toSchoolName: string;
  orderNo: string;
}

export interface ManagedTeacherAssignment {
  id: string;
  empId: string;
  name: string;
  designation: string;
  bps: string;
  cnic: string;
  loginGmail: string;
  schoolId: string;
  classId: string;
  assignedClassIds?: string[];
  section: string;
  subject: string;
  status: 'Active' | 'Transferred';
  history: TeacherTransferHistoryEntry[];
}

export interface RbacPermissionMatrixItem {
  id: string;
  capability: string;
  module: string;
  superAdmin: boolean;
  headmaster: boolean;
  teacher: boolean;
}

export interface GmailAuthAccount {
  id: string;
  role: UserRole;
  gmail: string;
  name: string;
  designation: string;
  bps: string;
  empId: string;
  photoUrl: string;
  assignedSchoolIds: string[];
  assignedClassIds?: string[];
  subjectScope?: string;
  linkedRecordId?: string;
}

export interface AuthSession {
  accountId: string;
  role: UserRole;
  gmail: string;
  name: string;
  designation: string;
  bps: string;
  empId: string;
  photoUrl: string;
  assignedSchoolIds: string[];
  assignedClassIds?: string[];
  subjectScope?: string;
  linkedRecordId?: string;
  signedInAt: string;
}

export type AdmissionClassLevel =
  | '1st'
  | '2nd'
  | '3rd'
  | '4th'
  | '5th'
  | '6th'
  | '7th'
  | '8th'
  | '9th'
  | '10th'
  | '11th'
  | '12th';

export type SpecialSubjectGroup =
  | 'Science - Bio'
  | 'Science - CS'
  | 'Humanities'
  | 'Pre-Medical'
  | 'Pre-Engineering'
  | 'ICS';

export interface AdmissionFormRecord {
  id: string;
  registrationNo: string;
  schoolEnrolmentNo: string;
  admissionDate: string;
  studentName: string;
  fatherName: string;
  dob: string;
  bForm: string;
  fatherCnic: string;
  caste: string;
  homeAddress: string;
  whatsappNumber: string;
  classLevel: AdmissionClassLevel;
  section: string;
  subjects: string[];
  specialGroup?: SpecialSubjectGroup;
  electiveSubjects: string[];
  photoUrl?: string;
  previousSchool?: string;
  schoolEmisCode: string;
  savedAt: string;
}

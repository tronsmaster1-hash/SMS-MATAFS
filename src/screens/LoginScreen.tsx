import { signInWithPopup, signOut } from 'firebase/auth';
import { useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import {
  isValidGmailAddress,
  MASTER_SUPER_ADMIN_GMAIL,
  normalizeGmail,
} from '../config/authConfig';
import { auth, firebaseStatus, googleProvider } from '../config/firebase';
import { ASSETS, SCHOOL_CONTEXT, SUPER_ADMIN_PROFILE } from '../data/seedData';
import { lookupAuthorizedRoleBindingInFirestore } from '../services/firestoreSync';
import {
  AdminPrincipalRecord,
  GmailAuthAccount,
  ManagedSchool,
  ManagedTeacherAssignment,
  UserRole,
} from '../types';

interface LoginScreenProps {
  schools: ManagedSchool[];
  adminsPrincipals: AdminPrincipalRecord[];
  managedTeachers: ManagedTeacherAssignment[];
  onSignIn: (account: GmailAuthAccount) => void;
}

const ROLE_PATH_META: {
  role: UserRole;
  title: string;
  shortLabel: string;
  bps: string;
  icon: string;
  portalName: string;
  scopeSummary: string;
  exclusiveRules: string[];
  placeholderGmail: string;
}[] = [
  {
    role: 'super-admin',
    title: 'Super Admin',
    shortLabel: 'Super Admin',
    bps: 'BPS-20 · Provincial HQ',
    icon: 'admin_panel_settings',
    portalName: 'Super Admin Master Gmail Portal',
    scopeSummary:
      'Global multi-school governance console locked strictly to the configured Master Super Admin Gmail address.',
    exclusiveRules: [
      `Locked exclusively to Master Gmail: ${MASTER_SUPER_ADMIN_GMAIL}`,
      'Any other Gmail address is automatically rejected',
      'Controls Principal Login Gmails, schools, transfers & RBAC',
    ],
    placeholderGmail: MASTER_SUPER_ADMIN_GMAIL,
  },
  {
    role: 'admin',
    title: 'Admin (District / Cluster)',
    shortLabel: 'Admin',
    bps: 'BPS-18 / BPS-19 · Cluster Scope',
    icon: 'domain',
    portalName: 'Admin Scoped Cluster Portal',
    scopeSummary:
      'Cluster oversight dashboard bound strictly to the exact Login Gmail assigned to your Admin profile by Super Admin.',
    exclusiveRules: [
      'Must match an active District Admin Login Gmail saved by Super Admin',
      'Shows ONLY campuses assigned to your Admin account',
      'Suspended or unassigned Gmail accounts are blocked',
    ],
    placeholderGmail: 'admin.lahorecity@gmail.com',
  },
  {
    role: 'headmaster',
    title: 'Principal / Headmaster',
    shortLabel: 'Principal (HM)',
    bps: 'BPS-18 · School Head',
    icon: 'school',
    portalName: 'Principal Operational School Portal',
    scopeSummary:
      'School operational console bound strictly to the exact Login Gmail saved on your Principal account by Super Admin.',
    exclusiveRules: [
      'Must match the exact Login Gmail saved by Super Admin on your Principal account',
      'Blank/unassigned or mismatched Gmails are rejected',
      'Authorizes Staff/Teacher Login Gmails for your assigned campus',
    ],
    placeholderGmail: 'principal.ghs1@gmail.com',
  },
  {
    role: 'teacher',
    title: 'Teacher / SST Faculty',
    shortLabel: 'Teacher',
    bps: 'BPS-16 / BPS-17 · Classroom Portal',
    icon: 'cast_for_education',
    portalName: 'Teacher Classroom Portal',
    scopeSummary:
      'Classroom workspace bound strictly to the exact Login Gmail saved on your Staff/Teacher profile by the Principal.',
    exclusiveRules: [
      'Must match the exact Login Gmail saved in your Staff Profile by the Principal',
      'Blank/unassigned or unauthorized Gmails are rejected',
      'Scoped strictly to your assigned campus, classes & subjects',
    ],
    placeholderGmail: 'teacher.ali8842@gmail.com',
  },
];

export function LoginScreen({
  schools,
  adminsPrincipals,
  managedTeachers,
  onSignIn,
}: LoginScreenProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('headmaster');
  const [gmailInput, setGmailInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const activeMeta = ROLE_PATH_META.find((r) => r.role === selectedRole) ?? ROLE_PATH_META[2];

  // Build authorized accounts dynamically from live configuration & provisioned records
  const authorizedAccountsByRole = useMemo(() => {
    const superAdminAcc: GmailAuthAccount = {
      id: 'auth-super-master',
      role: 'super-admin',
      gmail: MASTER_SUPER_ADMIN_GMAIL,
      name: SUPER_ADMIN_PROFILE.name,
      designation: SUPER_ADMIN_PROFILE.designation,
      bps: SUPER_ADMIN_PROFILE.bps,
      empId: SUPER_ADMIN_PROFILE.employeeId,
      photoUrl: SUPER_ADMIN_PROFILE.photoUrl,
      assignedSchoolIds: [],
    };

    const adminAccs: (GmailAuthAccount & { status: 'Active' | 'Suspended' })[] = adminsPrincipals
      .filter((a) => a.role === 'District Admin' && isValidGmailAddress(a.loginGmail))
      .map((a) => ({
        id: `auth-${a.id}`,
        role: 'admin',
        gmail: normalizeGmail(a.loginGmail),
        name: a.name,
        designation: 'District Admin (Scoped)',
        bps: a.bps,
        empId: a.empId,
        photoUrl: ASSETS.muhammadAli,
        assignedSchoolIds: a.assignedSchoolIds,
        linkedRecordId: a.id,
        status: a.status,
      }));

    const principalAccs: (GmailAuthAccount & { status: 'Active' | 'Suspended' })[] = adminsPrincipals
      .filter((a) => a.role === 'Principal / HM' && isValidGmailAddress(a.loginGmail))
      .map((a) => ({
        id: `auth-${a.id}`,
        role: 'headmaster',
        gmail: normalizeGmail(a.loginGmail),
        name: a.name,
        designation: 'Principal / Headmaster',
        bps: a.bps,
        empId: a.empId,
        photoUrl: ASSETS.muhammadAli,
        assignedSchoolIds: a.assignedSchoolIds,
        linkedRecordId: a.id,
        status: a.status,
      }));

    const teacherAccs: GmailAuthAccount[] = managedTeachers
      .filter((t) => isValidGmailAddress(t.loginGmail))
      .map((t) => ({
        id: `auth-${t.id}`,
        role: 'teacher',
        gmail: normalizeGmail(t.loginGmail),
        name: t.name,
        designation: t.designation,
        bps: t.bps,
        empId: t.empId,
        photoUrl: ASSETS.muhammadAli,
        assignedSchoolIds: [t.schoolId],
        assignedClassIds:
          t.assignedClassIds && t.assignedClassIds.length > 0 ? t.assignedClassIds : [t.classId],
        subjectScope: t.subject,
        linkedRecordId: t.id,
      }));

    return {
      'super-admin': [superAdminAcc],
      admin: adminAccs,
      headmaster: principalAccs,
      teacher: teacherAccs,
    };
  }, [adminsPrincipals, managedTeachers]);

  const unassignedAdmins = useMemo(
    () =>
      adminsPrincipals.filter(
        (a) => a.role === 'District Admin' && !isValidGmailAddress(a.loginGmail)
      ),
    [adminsPrincipals]
  );

  const unassignedPrincipals = useMemo(
    () =>
      adminsPrincipals.filter(
        (a) => a.role === 'Principal / HM' && !isValidGmailAddress(a.loginGmail)
      ),
    [adminsPrincipals]
  );

  const unassignedTeachers = useMemo(
    () => managedTeachers.filter((t) => !isValidGmailAddress(t.loginGmail)),
    [managedTeachers]
  );

  const findCrossRoleOwner = (normalized: string): string | null => {
    if (normalized === MASTER_SUPER_ADMIN_GMAIL) return 'Super Admin';
    const adm = adminsPrincipals.find((a) => normalizeGmail(a.loginGmail) === normalized);
    if (adm) return adm.role === 'District Admin' ? 'Admin (District / Cluster)' : 'Principal / Headmaster';
    const tch = managedTeachers.find((t) => normalizeGmail(t.loginGmail) === normalized);
    if (tch) return 'Teacher / SST Faculty';
    return null;
  };

  /**
   * Strict Gmail verification with zero open/any-Gmail bypasses.
   * Returns either an authorized GmailAuthAccount or a clear denial reason.
   */
  const resolveAuthorizedRoleAccount = (
    roleToCheck: UserRole,
    rawGmail: string,
    overrideAdmin?: AdminPrincipalRecord,
    overrideTeacher?: ManagedTeacherAssignment,
    overrideSchool?: ManagedSchool
  ): { account?: GmailAuthAccount; error?: string } => {
    const normalized = normalizeGmail(rawGmail);

    if (!normalized || !isValidGmailAddress(normalized)) {
      return {
        error: 'Enter a valid authorized Google Gmail address ending in @gmail.com.',
      };
    }

    // 1. SUPER ADMIN: Strictly locked to MASTER_SUPER_ADMIN_GMAIL
    if (roleToCheck === 'super-admin') {
      if (normalized !== MASTER_SUPER_ADMIN_GMAIL) {
        return {
          error: `Access rejected: "${normalized}" is not the configured Master Super Admin Gmail. Super Admin login is strictly restricted to ${MASTER_SUPER_ADMIN_GMAIL}.`,
        };
      }
      return { account: authorizedAccountsByRole['super-admin'][0] };
    }

    // 2. DISTRICT ADMIN: Bound to Super Admin's assigned District Admin Login Gmail
    if (roleToCheck === 'admin') {
      const matched =
        (overrideAdmin &&
        overrideAdmin.role === 'District Admin' &&
        normalizeGmail(overrideAdmin.loginGmail) === normalized
          ? overrideAdmin
          : undefined) ??
        adminsPrincipals.find(
          (a) => a.role === 'District Admin' && normalizeGmail(a.loginGmail) === normalized
        );
      if (!matched) {
        const otherRole = findCrossRoleOwner(normalized);
        return {
          error: otherRole
            ? `"${normalized}" belongs to the ${otherRole} portal, not District Admin. Switch portals or enter your authorized District Admin Gmail.`
            : `Access denied: "${normalized}" is not bound to any District Admin account. Contact Super Admin to assign your Login Gmail.`,
        };
      }
      if (matched.status === 'Suspended') {
        return {
          error: `Access suspended for ${matched.name} (${normalized}). Contact Super Admin to restore access.`,
        };
      }
      if (matched.assignedSchoolIds.length === 0) {
        return {
          error: `Access blocked for ${matched.name}: No schools are assigned to this District Admin account yet.`,
        };
      }
      return {
        account: {
          id: `auth-${matched.id}`,
          role: 'admin',
          gmail: normalized,
          name: matched.name,
          designation: 'District Admin (Scoped)',
          bps: matched.bps,
          empId: matched.empId,
          photoUrl: ASSETS.muhammadAli,
          assignedSchoolIds: matched.assignedSchoolIds,
          linkedRecordId: matched.id,
        },
      };
    }

    // 3. PRINCIPAL / HM: Bound strictly to the exact Login Gmail saved by Super Admin
    if (roleToCheck === 'headmaster') {
      const matched =
        (overrideAdmin &&
        overrideAdmin.role === 'Principal / HM' &&
        normalizeGmail(overrideAdmin.loginGmail) === normalized
          ? overrideAdmin
          : undefined) ??
        adminsPrincipals.find(
          (a) => a.role === 'Principal / HM' && normalizeGmail(a.loginGmail) === normalized
        );
      if (!matched) {
        const otherRole = findCrossRoleOwner(normalized);
        return {
          error: otherRole
            ? `"${normalized}" is registered to the ${otherRole} portal, not Principal / Headmaster.`
            : `Access denied: "${normalized}" is not an authorized Principal Login Gmail. A Principal can log in ONLY with the exact Gmail saved on their account by Super Admin.`,
        };
      }
      if (matched.status === 'Suspended') {
        return {
          error: `Access suspended for Principal ${matched.name} (${normalized}). Contact Super Admin.`,
        };
      }
      const primarySchoolId = matched.assignedSchoolIds[0];
      const assignedSchool =
        (overrideSchool?.id === primarySchoolId ? overrideSchool : undefined) ??
        schools.find((s) => s.id === primarySchoolId);
      if (!primarySchoolId || !assignedSchool) {
        return {
          error: `Access blocked for ${matched.name}: No active campus is assigned to this Principal account.`,
        };
      }
      if (assignedSchool.status === 'Archived' || assignedSchool.status === 'Inactive') {
        return {
          error: `Campus access unavailable: ${assignedSchool.name} is currently ${assignedSchool.status}.`,
        };
      }
      return {
        account: {
          id: `auth-${matched.id}`,
          role: 'headmaster',
          gmail: normalized,
          name: matched.name,
          designation: 'Senior Headmaster / Principal',
          bps: matched.bps,
          empId: matched.empId,
          photoUrl: ASSETS.muhammadAli,
          assignedSchoolIds: matched.assignedSchoolIds,
          linkedRecordId: matched.id,
        },
      };
    }

    // 4. STAFF / TEACHER: Bound strictly to the exact Login Gmail saved by Principal
    const matchedTeacher =
      (overrideTeacher && normalizeGmail(overrideTeacher.loginGmail) === normalized
        ? overrideTeacher
        : undefined) ??
      managedTeachers.find((t) => normalizeGmail(t.loginGmail) === normalized);
    if (!matchedTeacher) {
      const otherRole = findCrossRoleOwner(normalized);
      return {
        error: otherRole
          ? `"${normalized}" belongs to the ${otherRole} portal, not Teacher / Staff.`
          : `Access denied: "${normalized}" is not bound to any Staff / Teacher profile. Ask your Principal to save your authorized Login Gmail in Staff Management.`,
      };
    }
    const teacherSchool =
      (overrideSchool?.id === matchedTeacher.schoolId ? overrideSchool : undefined) ??
      schools.find((s) => s.id === matchedTeacher.schoolId);
    if (!teacherSchool || teacherSchool.status === 'Archived') {
      return {
        error: `Access blocked: Assigned school for ${matchedTeacher.name} is archived or unavailable.`,
      };
    }
    return {
      account: {
        id: `auth-${matchedTeacher.id}`,
        role: 'teacher',
        gmail: normalized,
        name: matchedTeacher.name,
        designation: matchedTeacher.designation,
        bps: matchedTeacher.bps,
        empId: matchedTeacher.empId,
        photoUrl: ASSETS.muhammadAli,
        assignedSchoolIds: [matchedTeacher.schoolId],
        assignedClassIds:
          matchedTeacher.assignedClassIds && matchedTeacher.assignedClassIds.length > 0
            ? matchedTeacher.assignedClassIds
            : [matchedTeacher.classId],
        subjectScope: matchedTeacher.subject,
        linkedRecordId: matchedTeacher.id,
      },
    };
  };

  const attemptRoleGmailSignIn = (roleToCheck: UserRole, rawGmail: string) => {
    const { account, error } = resolveAuthorizedRoleAccount(roleToCheck, rawGmail);
    if (!account) {
      setErrorMsg(error ?? 'Unauthorized Gmail account.');
      return;
    }
    setErrorMsg(null);
    onSignIn(account);
  };

  const handleGooglePopupSignIn = async () => {
    if (!auth || !googleProvider || !firebaseStatus.isConfigured) {
      setErrorMsg('Firebase Google Auth is not configured in this environment. Use an authorized role Gmail below.');
      return;
    }
    setGoogleLoading(true);
    setErrorMsg(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const googleEmail = result.user?.email ?? '';
      let resolved = resolveAuthorizedRoleAccount(selectedRole, googleEmail);

      // If not found in local seed yet, check live Firestore authorization binding
      if (!resolved.account && selectedRole !== 'super-admin') {
        try {
          const remote = await lookupAuthorizedRoleBindingInFirestore(selectedRole, googleEmail);
          if (remote.adminPrincipal || remote.teacher) {
            resolved = resolveAuthorizedRoleAccount(
              selectedRole,
              googleEmail,
              remote.adminPrincipal,
              remote.teacher,
              remote.school
            );
          }
        } catch {
          // Permission denied or unindexed; keep denial message from local verification
        }
      }

      if (!resolved.account) {
        await signOut(auth);
        setErrorMsg(
          resolved.error ??
            `Access denied: Google account "${googleEmail}" is not authorized for ${activeMeta.title}.`
        );
        return;
      }

      onSignIn({
        ...resolved.account,
        photoUrl: result.user.photoURL || resolved.account.photoUrl,
      });
    } catch (err) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: string }).code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Google sign-in popup was closed before completing authentication.');
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg('This preview domain is not yet authorized in Firebase Console -> Authentication -> Settings.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed. Try again or use a local preview account.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    attemptRoleGmailSignIn(selectedRole, gmailInput);
  };

  const describeSchools = (schoolIds: string[]) => {
    if (schoolIds.length === 0) return 'All Punjab Network Schools (Global)';
    return schoolIds
      .map((id) => schools.find((s) => s.id === id)?.schoolCode ?? id)
      .join(', ');
  };

  const roleQuickAccounts = authorizedAccountsByRole[selectedRole];

  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col">
      {/* Top Institutional Header Bar */}
      <header className="border-b border-outline-variant/40 bg-surface-container-lowest/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-outline-variant/50 bg-white shrink-0">
              <SafeImage
                src={SCHOOL_CONTEXT.crestImageUrl}
                alt="TaleemERP Official Crest"
                fallbackText="SED"
                className="w-full h-full object-contain p-1"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[17px] font-bold text-primary tracking-tight leading-tight">
                TaleemERP · Strict Gmail-Bound Identity Gateway
              </p>
              <p className="text-[11px] text-on-surface-variant truncate">
                {SCHOOL_CONTEXT.name} · EMIS {SCHOOL_CONTEXT.emisCode} · {SCHOOL_CONTEXT.academicYear}
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg ${
                firebaseStatus.isConfigured
                  ? 'text-primary bg-primary-fixed/40'
                  : 'text-on-surface-variant bg-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">
                {firebaseStatus.isConfigured ? 'cloud_done' : 'cloud_off'}
              </span>
              <span>
                {firebaseStatus.isConfigured
                  ? `Firebase · ${firebaseStatus.projectId}`
                  : 'Local Seed Fallback'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary bg-primary-fixed/40 px-3 py-1.5 rounded-lg">
              <span className="material-symbols-outlined text-[16px]">verified_user</span>
              <span>Strict Gmail Binding</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-primary">
              Strict Authorized-Gmail Authentication
            </p>
            <h1 className="font-display text-[24px] sm:text-[28px] font-bold text-on-surface tracking-tight mt-0.5">
              Select Your Authorized Role Portal
            </h1>
            <p className="text-[13px] text-on-surface-variant mt-1 max-w-2xl">
              Every role requires an exact match against its provisioned Gmail: Master Gmail for Super
              Admin, Super Admin-assigned Gmail for Principals/Admins, and Principal-assigned Gmail for
              Staff/Teachers. Unauthorized Gmails are blocked.
            </p>
          </div>
        </section>

        {/* 4 Dedicated Role Path Selectors */}
        <section
          role="tablist"
          aria-label="Select Role Sign-In Path"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          {ROLE_PATH_META.map((item) => {
            const isActive = selectedRole === item.role;
            return (
              <button
                key={item.role}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setSelectedRole(item.role);
                  setGmailInput('');
                  setErrorMsg(null);
                }}
                className={`text-left p-4 rounded-2xl border transition-colors flex items-start gap-3 min-h-[88px] ${
                  isActive
                    ? 'bg-primary-container text-on-primary border-primary shadow-[0_6px_18px_rgba(6,95,70,0.2)]'
                    : 'bg-surface-container-lowest border-outline-variant/50 hover:bg-surface-container-low text-on-surface'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive ? 'bg-white/15 text-white' : 'bg-primary-fixed/50 text-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[22px]">{item.icon}</span>
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold leading-tight">{item.title}</p>
                  <p
                    className={`text-[11px] mt-1 font-medium ${
                      isActive ? 'text-primary-fixed' : 'text-on-surface-variant'
                    }`}
                  >
                    {item.bps}
                  </p>
                </div>
              </button>
            );
          })}
        </section>

        {/* Selected Role Gmail Sign-In Card + Provisioned Accounts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Dedicated Gmail Login Form */}
          <section className="lg:col-span-6 bg-surface-container-lowest rounded-2xl border border-outline-variant/45 shadow-[0_2px_10px_rgba(19,27,46,0.05)] p-5 sm:p-6 space-y-5">
            <div className="flex items-start gap-3.5 pb-4 border-b border-outline-variant/35">
              <div className="w-11 h-11 rounded-xl bg-primary-fixed/55 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">{activeMeta.icon}</span>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  {activeMeta.bps}
                </p>
                <h2 className="font-display text-[19px] font-bold text-on-surface mt-0.5">
                  {activeMeta.portalName}
                </h2>
                <p className="text-[12px] text-on-surface-variant mt-1 leading-relaxed">
                  {activeMeta.scopeSummary}
                </p>
              </div>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface">
                  Authorized {activeMeta.title} Gmail Address
                </span>
                <div className="mt-1.5 relative">
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2">
                    mail
                  </span>
                  <input
                    type="email"
                    value={gmailInput}
                    onChange={(e) => {
                      setGmailInput(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder={activeMeta.placeholderGmail}
                    autoComplete="email"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/60 text-[13px] font-medium text-on-surface min-h-[46px] focus:outline-2 focus:outline-primary"
                  />
                </div>
              </label>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-error-container/65 border border-error/35 text-on-error-container text-[12px] font-medium flex items-start gap-2"
                >
                  <span className="material-symbols-outlined text-[17px] shrink-0 mt-0.5">
                    gpp_bad
                  </span>
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold hover:bg-primary transition-colors min-h-[46px] flex items-center justify-center gap-2 shadow-[0_3px_10px_rgba(6,95,70,0.2)]"
              >
                <span className="material-symbols-outlined text-[19px]">login</span>
                <span>Verify &amp; Sign In to {activeMeta.shortLabel} Dashboard</span>
              </button>
            </form>

            {firebaseStatus.isConfigured && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-outline-variant/40" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    Or Firebase Google OAuth
                  </span>
                  <div className="h-px flex-1 bg-outline-variant/40" />
                </div>
                <button
                  type="button"
                  disabled={googleLoading}
                  onClick={handleGooglePopupSignIn}
                  className="w-full py-3 px-4 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/60 text-on-surface text-[13px] font-semibold transition-colors min-h-[46px] flex items-center justify-center gap-2.5 disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[19px] text-primary">
                    account_circle
                  </span>
                  <span>
                    {googleLoading
                      ? 'Verifying Google Account...'
                      : `Sign In with Google (${activeMeta.shortLabel})`}
                  </span>
                </button>
              </div>
            )}

            <div className="rounded-xl bg-surface-container-low/75 border border-outline-variant/35 p-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                Strict Gmail-Lock Enforcement Policy
              </p>
              <ul className="space-y-1.5 text-[12px] text-on-surface-variant">
                {activeMeta.exclusiveRules.map((rule) => (
                  <li key={rule} className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-[15px] text-primary shrink-0 mt-0.5">
                      lock
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Right: Provisioned Authorized Gmail Accounts for Selected Role */}
          <div className="lg:col-span-6 space-y-5">
            <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/45 p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-[16px] font-bold text-on-surface">
                    Authorized Gmails · {activeMeta.title}
                  </h3>
                  <p className="text-[12px] text-on-surface-variant">
                    Live provisioned accounts permitted to sign in to this role
                  </p>
                </div>
                <span className="text-[11px] font-mono font-bold text-primary">
                  {roleQuickAccounts.length} Bound
                </span>
              </div>

              <div className="space-y-2.5">
                {roleQuickAccounts.length === 0 ? (
                  <p className="text-[12px] text-on-surface-variant py-4 text-center">
                    No authorized Gmail accounts are currently bound for this role.
                  </p>
                ) : (
                  roleQuickAccounts.map((acc) => {
                    const isSuspended = 'status' in acc && acc.status === 'Suspended';
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => attemptRoleGmailSignIn(acc.role, acc.gmail)}
                        className="w-full text-left p-3.5 rounded-xl bg-surface-container-low/75 border border-outline-variant/45 hover:bg-primary-fixed/25 hover:border-primary/60 transition-colors flex items-center justify-between gap-3 min-h-[68px]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[12px] font-bold text-primary">
                              {acc.gmail}
                            </span>
                            <span className="text-[11px] font-semibold text-on-surface-variant">
                              · {acc.bps}
                            </span>
                            {isSuspended && (
                              <span className="text-[11px] font-bold text-error">· Suspended</span>
                            )}
                          </div>
                          <p className="text-[14px] font-bold text-on-surface mt-0.5">
                            {acc.name} ({acc.empId})
                          </p>
                          <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">
                            Scope: {describeSchools(acc.assignedSchoolIds)}
                            {acc.assignedClassIds
                              ? ` · Classes: ${acc.assignedClassIds.join(', ')}`
                              : ''}
                          </p>
                        </div>
                        <span className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-[11px] font-semibold shrink-0">
                          Sign In
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {selectedRole === 'admin' && unassignedAdmins.length > 0 && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-[11px] text-on-surface-variant">
                  <strong className="text-on-surface">
                    {unassignedAdmins.length} District Admin(s) blocked (no Login Gmail):
                  </strong>{' '}
                  {unassignedAdmins.map((a) => `${a.name} (${a.empId})`).join(', ')} — Super Admin
                  must assign a Login Gmail before sign-in is allowed.
                </div>
              )}

              {selectedRole === 'headmaster' && unassignedPrincipals.length > 0 && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-[11px] text-on-surface-variant">
                  <strong className="text-on-surface">
                    {unassignedPrincipals.length} Principal(s) blocked (no Login Gmail):
                  </strong>{' '}
                  {unassignedPrincipals.map((p) => `${p.name} (${p.empId})`).join(', ')} — Super Admin
                  must assign a Login Gmail before sign-in is allowed.
                </div>
              )}

              {selectedRole === 'teacher' && unassignedTeachers.length > 0 && (
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-[11px] text-on-surface-variant">
                  <strong className="text-on-surface">
                    {unassignedTeachers.length} Staff member(s) blocked (no Login Gmail):
                  </strong>{' '}
                  {unassignedTeachers.map((t) => `${t.name} (${t.empId})`).join(', ')} — Principal
                  must save a Login Gmail on their profile before sign-in is allowed.
                </div>
              )}
            </section>

            {/* Quick Role-Path Matrix */}
            <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/45 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold text-on-surface">
                  All 4 Role-Locked Authorized Gmails
                </h3>
                <span className="text-[11px] text-on-surface-variant">Live Binding Status</span>
              </div>
              <div className="divide-y divide-outline-variant/30 text-[12px]">
                {ROLE_PATH_META.map((meta) => {
                  const firstAcc = authorizedAccountsByRole[meta.role][0];
                  return (
                    <div
                      key={meta.role}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-on-surface">
                          {meta.shortLabel}{' '}
                          <span className="font-mono text-[11px] font-normal text-primary">
                            · {firstAcc ? firstAcc.gmail : 'No Authorized Gmail Bound'}
                          </span>
                        </p>
                        <p className="text-[11px] text-on-surface-variant truncate">
                          {firstAcc
                            ? `${firstAcc.name} · ${describeSchools(firstAcc.assignedSchoolIds)}`
                            : 'Assign Login Gmail to unlock this role'}
                        </p>
                      </div>
                      {firstAcc && (
                        <button
                          type="button"
                          onClick={() => attemptRoleGmailSignIn(meta.role, firstAcc.gmail)}
                          className="px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-[11px] font-semibold shrink-0 min-h-[34px]"
                        >
                          Launch {meta.shortLabel}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

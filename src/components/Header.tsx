import { SchoolContext, TabId, TeacherProfile, UserRole } from '../types';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenModules: () => void;
  school: SchoolContext;
  activePersona: TeacherProfile;
  role: UserRole;
  signedInGmail: string;
  onSignOut: () => void;
  unreadCount: number;
  onOpenNotifications: () => void;
}

const HEADMASTER_NAV: { id: TabId; label: string }[] = [
  { id: 'dashboard', label: 'School Dashboard' },
  { id: 'classes', label: 'Classes' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'marks', label: 'Marks' },
  { id: 'timetable', label: 'Timetable' },
  { id: 'gazette', label: 'Gazette' },
  { id: 'finance', label: 'NSB & Fees' },
];

const TEACHER_NAV: { id: TabId; label: string }[] = [
  { id: 'dashboard', label: 'Teacher Portal' },
  { id: 'classes', label: 'My Classes' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'marks', label: 'Marks' },
  { id: 'timetable', label: 'Timetable' },
  { id: 'leave-audit', label: 'My Leave & E-File' },
];

const SUPER_ADMIN_NAV: { id: TabId; label: string }[] = [
  { id: 'super-admin', label: 'Super Admin Command' },
  { id: 'profile', label: 'Account' },
];

const ADMIN_NAV: { id: TabId; label: string }[] = [
  { id: 'admin', label: 'Admin Cluster' },
  { id: 'profile', label: 'Account' },
];

const SECONDARY_TABS: TabId[] = [
  'admission-form',
  'id-cards',
  'compliance',
  'leave-audit',
  'inventory',
  'attendance-register',
  'profile',
];

function roleHomeTab(role: UserRole): TabId {
  if (role === 'super-admin') return 'super-admin';
  if (role === 'admin') return 'admin';
  return 'dashboard';
}

function roleBadgeLabel(role: UserRole): string {
  if (role === 'super-admin') return 'Super Admin';
  if (role === 'admin') return 'Admin';
  if (role === 'headmaster') return 'Principal (HM)';
  return 'Teacher';
}

function roleInitials(role: UserRole): string {
  if (role === 'super-admin') return 'SA';
  if (role === 'admin') return 'AD';
  if (role === 'headmaster') return 'HM';
  return 'TR';
}

export function Header({
  activeTab,
  onSelectTab,
  onOpenModules,
  school,
  activePersona,
  role,
  signedInGmail,
  onSignOut,
  unreadCount,
  onOpenNotifications,
}: HeaderProps) {
  const desktopNav =
    role === 'super-admin'
      ? SUPER_ADMIN_NAV
      : role === 'admin'
        ? ADMIN_NAV
        : role === 'headmaster'
          ? HEADMASTER_NAV
          : TEACHER_NAV;

  const showModulesButton = role === 'headmaster' || role === 'teacher';
  const showNotificationsBell = role === 'headmaster' || role === 'teacher';
  const isModuleActive =
    role === 'headmaster'
      ? SECONDARY_TABS.includes(activeTab)
      : role === 'teacher' && (activeTab === 'attendance-register' || activeTab === 'profile');

  return (
    <header className="no-print fixed top-0 inset-x-0 z-50 bg-surface/94 backdrop-blur-xl border-b border-outline-variant/40 pt-safe">
      <div className="max-w-7xl mx-auto h-16 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3">
        {/* School Identity */}
        <button
          type="button"
          onClick={() => onSelectTab(roleHomeTab(role))}
          className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-primary rounded-lg"
        >
          <div className="w-9 h-9 rounded-lg bg-primary-container flex items-center justify-center text-on-primary shrink-0 shadow-[0_2px_6px_rgba(6,95,70,0.22)]">
            <span className="material-symbols-outlined text-[21px]">account_balance</span>
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-[16px] leading-tight font-bold text-primary tracking-tight whitespace-nowrap">
                TaleemERP
              </span>
              <span className="hidden sm:inline text-[11px] font-medium text-on-surface-variant whitespace-nowrap">
                · {school.academicYear}
              </span>
            </div>
            <div className="inline-flex items-center gap-1 text-on-surface-variant text-[11px] font-medium leading-tight truncate max-w-[175px] sm:max-w-[260px]">
              <span className="truncate">
                {role === 'super-admin'
                  ? 'Provincial Multi-School Network'
                  : role === 'admin'
                    ? `Cluster Oversight · ${school.name}`
                    : `${school.name} · EMIS ${school.emisCode}`}
              </span>
            </div>
          </div>
        </button>

        {/* Role-Exclusive Desktop Primary Nav */}
        <nav
          aria-label="Primary Navigation"
          className="hidden xl:flex items-center gap-0.5"
        >
          {desktopNav.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`px-2.5 py-2 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                  isActive
                    ? 'bg-primary-fixed/60 text-on-primary-fixed font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {showModulesButton && (
            <button
              type="button"
              onClick={onOpenModules}
              className={`px-2.5 py-2 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors min-h-[38px] inline-flex items-center gap-1 ${
                isModuleActive
                  ? 'bg-primary-fixed/60 text-on-primary-fixed font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
              }`}
            >
              <span>Modules</span>
              <span className="material-symbols-outlined text-[16px]">apps</span>
            </button>
          )}
        </nav>

        {/* Right Controls: Locked Gmail Scope + Sign Out / Switch Gmail + Modules + Bell + Profile */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-surface-container-low border border-outline-variant/45 text-[11px]"
            title={`Locked to ${roleBadgeLabel(role)} via ${signedInGmail}`}
          >
            <span className="material-symbols-outlined text-[14px] text-primary">lock</span>
            <span className="font-bold text-primary whitespace-nowrap">{roleBadgeLabel(role)}</span>
            <span className="font-mono text-on-surface-variant truncate max-w-[155px]">
              {signedInGmail}
            </span>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            title="Sign out to switch Gmail account & role"
            className="px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/55 hover:bg-surface-container text-on-surface text-[11px] font-semibold inline-flex items-center gap-1 min-h-[36px] whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px] text-primary">logout</span>
            <span className="hidden sm:inline">Switch Gmail</span>
            <span className="sm:hidden">Sign Out</span>
          </button>

          {showModulesButton && (
            <button
              type="button"
              onClick={onOpenModules}
              aria-label="Open Allowed Modules"
              className="hidden lg:inline-flex xl:hidden px-3 py-1.5 rounded-lg bg-surface-container-low text-on-surface text-[12px] font-semibold items-center gap-1 min-h-[38px]"
            >
              <span className="material-symbols-outlined text-[18px]">apps</span>
              <span>Modules</span>
            </button>
          )}

          {showNotificationsBell && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[22px]">notifications</span>
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-secondary-container ring-2 ring-surface"
                />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            aria-label={`${activePersona.name} Profile`}
            title={`${activePersona.name} (${activePersona.bps}) · ${signedInGmail}`}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container-high transition-colors focus-visible:outline-2 focus-visible:outline-primary"
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center ring-2 text-[11px] font-display font-bold transition-colors ${
                activeTab === 'profile'
                  ? 'bg-primary-container ring-primary-fixed text-on-primary'
                  : 'bg-primary ring-primary-fixed/40 text-on-primary'
              }`}
            >
              {roleInitials(role)}
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}

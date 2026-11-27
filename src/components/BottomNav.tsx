import { TabId, UserRole } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  role: UserRole;
  onSelectTab: (tab: TabId) => void;
  onOpenModules: () => void;
  onSignOut: () => void;
}

const PRIMARY_TABS: TabId[] = ['dashboard', 'classes', 'attendance', 'marks'];

export function BottomNav({
  activeTab,
  role,
  onSelectTab,
  onOpenModules,
  onSignOut,
}: BottomNavProps) {
  const isModuleTab = !PRIMARY_TABS.includes(activeTab);

  const items: { id: string; label: string; icon: string; active: boolean; onClick: () => void }[] =
    role === 'super-admin'
      ? [
          {
            id: 'super-admin',
            label: 'Command',
            icon: 'admin_panel_settings',
            active: activeTab === 'super-admin',
            onClick: () => onSelectTab('super-admin'),
          },
          {
            id: 'profile',
            label: 'Account',
            icon: 'account_circle',
            active: activeTab === 'profile',
            onClick: () => onSelectTab('profile'),
          },
          {
            id: 'sign-out',
            label: 'Switch Gmail',
            icon: 'logout',
            active: false,
            onClick: onSignOut,
          },
        ]
      : role === 'admin'
        ? [
            {
              id: 'admin',
              label: 'Cluster',
              icon: 'domain',
              active: activeTab === 'admin',
              onClick: () => onSelectTab('admin'),
            },
            {
              id: 'profile',
              label: 'Account',
              icon: 'account_circle',
              active: activeTab === 'profile',
              onClick: () => onSelectTab('profile'),
            },
            {
              id: 'sign-out',
              label: 'Switch Gmail',
              icon: 'logout',
              active: false,
              onClick: onSignOut,
            },
          ]
        : [
            {
              id: 'dashboard',
              label: role === 'teacher' ? 'Portal' : 'Dashboard',
              icon: 'dashboard',
              active: activeTab === 'dashboard',
              onClick: () => onSelectTab('dashboard'),
            },
            {
              id: 'classes',
              label: 'Classes',
              icon: 'groups',
              active: activeTab === 'classes',
              onClick: () => onSelectTab('classes'),
            },
            {
              id: 'attendance',
              label: 'Attendance',
              icon: 'event_available',
              active: activeTab === 'attendance' || activeTab === 'attendance-register',
              onClick: () => onSelectTab('attendance'),
            },
            {
              id: 'marks',
              label: 'Marks',
              icon: 'edit_square',
              active: activeTab === 'marks',
              onClick: () => onSelectTab('marks'),
            },
            {
              id: 'modules',
              label: 'Modules',
              icon: 'apps',
              active: isModuleTab && activeTab !== 'attendance-register',
              onClick: onOpenModules,
            },
          ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="no-print lg:hidden fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/95 backdrop-blur-xl border-t border-outline-variant/40 shadow-[0_-2px_12px_rgba(0,0,0,0.05)]"
    >
      <div
        className={`grid items-center h-16 px-1 ${
          items.length === 3 ? 'grid-cols-3' : 'grid-cols-5'
        }`}
      >
        {items.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={tab.onClick}
            aria-current={tab.active ? 'page' : undefined}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-lg transition-colors gap-0.5 focus-visible:outline-2 focus-visible:outline-primary ${
              tab.active
                ? 'text-primary font-semibold'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span
              className={`text-[22px] leading-none ${
                tab.active
                  ? 'material-symbols-outlined material-symbols-filled'
                  : 'material-symbols-outlined'
              }`}
            >
              {tab.icon}
            </span>
            <span className="text-[11px] leading-[14px] tracking-tight whitespace-nowrap">
              {tab.label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}

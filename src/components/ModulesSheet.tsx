import { SchoolContext, TabId, UserRole } from '../types';

interface ModulesSheetProps {
  open: boolean;
  activeTab: TabId;
  role: UserRole;
  school?: SchoolContext;
  onClose: () => void;
  onSelectTab: (tab: TabId) => void;
}

interface ModuleItem {
  id: TabId;
  title: string;
  subtitle: string;
  icon: string;
  allowedRoles: UserRole[];
}

const MODULE_GROUPS: {
  group: string;
  items: ModuleItem[];
}[] = [
  {
    group: 'Campus Operations & Academic',
    items: [
      {
        id: 'dashboard',
        title: 'School Operational Dashboard',
        subtitle: 'Assigned campus roll, marks & circulars',
        icon: 'dashboard',
        allowedRoles: ['headmaster', 'teacher'],
      },
      {
        id: 'admission-form',
        title: 'A4 Admission Form',
        subtitle: 'Auto-Reg, Photo & Class 9th+ Groups',
        icon: 'assignment_ind',
        allowedRoles: ['headmaster'],
      },
      {
        id: 'timetable',
        title: 'Timetable & Schedule',
        subtitle: 'Mon–Sat master grid & room schedule',
        icon: 'calendar_month',
        allowedRoles: ['headmaster', 'teacher'],
      },
      {
        id: 'attendance-register',
        title: 'A4 Monthly Register',
        subtitle: 'Form SED-ATT-03B printable register',
        icon: 'fact_check',
        allowedRoles: ['headmaster', 'teacher'],
      },
      {
        id: 'gazette',
        title: 'Gazette & Certificates',
        subtitle: 'Result cards (444/500), SLC & Bonafide',
        icon: 'workspace_premium',
        allowedRoles: ['headmaster'],
      },
      {
        id: 'id-cards',
        title: 'ID Cards (CR-80)',
        subtitle: 'Student/Staff cards & A4 2×4 batch',
        icon: 'badge',
        allowedRoles: ['headmaster'],
      },
    ],
  },
  {
    group: 'Finance, HRMIS & Compliance',
    items: [
      {
        id: 'finance',
        title: 'NSB Ledger & Fees',
        subtitle: 'PKR 1.85M cashbook, challans & transfers',
        icon: 'account_balance_wallet',
        allowedRoles: ['headmaster'],
      },
      {
        id: 'leave-audit',
        title: 'Staff Gmails, Leaves & E-File',
        subtitle: 'Assign Staff Login Gmails, leaves & service records',
        icon: 'verified_user',
        allowedRoles: ['headmaster', 'teacher'],
      },
      {
        id: 'inventory',
        title: 'Stock & Inventory',
        subtitle: 'Lab equipment & furniture register',
        icon: 'inventory_2',
        allowedRoles: ['headmaster'],
      },
      {
        id: 'compliance',
        title: 'School & Photo Compliance',
        subtitle: 'Crest, campus & portrait check',
        icon: 'photo_camera',
        allowedRoles: ['headmaster'],
      },
      {
        id: 'profile',
        title: 'Account & Gmail Session',
        subtitle: 'Active Gmail scope, preferences & sign out',
        icon: 'account_circle',
        allowedRoles: ['super-admin', 'admin', 'headmaster', 'teacher'],
      },
    ],
  },
];

export function ModulesSheet({
  open,
  activeTab,
  role,
  school,
  onClose,
  onSelectTab,
}: ModulesSheetProps) {
  if (!open) return null;

  const visibleGroups = MODULE_GROUPS.map((grp) => ({
    ...grp,
    items: grp.items.filter((it) => it.allowedRoles.includes(role)),
  })).filter((grp) => grp.items.length > 0);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-on-surface/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Authorized TaleemERP Modules"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 shadow-2xl max-h-[86dvh] flex flex-col overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1.5 bg-outline-variant rounded-full mx-auto mt-3" />

        <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between">
          <div>
            <h2 className="font-display text-[18px] font-bold text-on-surface">
              Authorized Role Modules
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              {school
                ? `${school.name} · EMIS ${school.emisCode} · ${school.academicYear}`
                : 'Govt High School No. 1, Lahore · EMIS 35210042 · AY 2025–26'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modules drawer"
            className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {visibleGroups.map((grp) => (
            <div key={grp.group} className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                {grp.group}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {grp.items.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        onClose();
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 min-h-[64px] ${
                        isActive
                          ? 'bg-primary-fixed/50 border-primary text-on-primary-fixed'
                          : 'bg-surface-container-low/60 border-outline-variant/40 hover:bg-surface-container-low'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[21px] text-primary shrink-0 mt-0.5">
                        {item.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-on-surface truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-on-surface-variant leading-snug mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

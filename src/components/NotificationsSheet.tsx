import { NotificationItem, TabId } from '../types';

interface NotificationsSheetProps {
  open: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onSelectNotification: (item: NotificationItem) => void;
}

const CATEGORY_META: Record<
  NotificationItem['category'],
  { label: string; icon: string; badgeClass: string }
> = {
  deadline: {
    label: 'Deadline',
    icon: 'schedule',
    badgeClass: 'bg-secondary-fixed text-on-secondary-fixed-variant',
  },
  attendance: {
    label: 'Attendance',
    icon: 'event_available',
    badgeClass: 'bg-error-container text-on-error-container',
  },
  circular: {
    label: 'Circular',
    icon: 'campaign',
    badgeClass: 'bg-primary-fixed text-on-primary-fixed',
  },
};

export function NotificationsSheet({
  open,
  onClose,
  notifications,
  onMarkAllRead,
  onSelectNotification,
}: NotificationsSheetProps) {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-start lg:justify-end bg-on-surface/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Institutional Alerts and Circulars"
      onClick={onClose}
    >
      <div
        className="w-full lg:max-w-md lg:mt-20 lg:mr-4 bg-surface-container-lowest rounded-t-3xl lg:rounded-2xl shadow-xl border border-outline-variant/40 max-h-[82dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="lg:hidden w-10 h-1.5 bg-outline-variant rounded-full mx-auto mt-3" />

        <div className="px-5 py-4 flex items-center justify-between border-b border-outline-variant/40">
          <div>
            <h2 className="font-display text-[17px] font-bold text-on-surface">
              Notices & Alerts
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              {unreadCount > 0 ? `${unreadCount} unread institutional alerts` : 'All caught up'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-3 py-1.5 text-[12px] font-medium text-primary hover:bg-primary-fixed/40 rounded-lg transition-colors min-h-[36px] whitespace-nowrap"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </div>

        <div className="overflow-y-auto divide-y divide-outline-variant/30">
          {notifications.map((item) => {
            const meta = CATEGORY_META[item.category];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectNotification(item)}
                className={`w-full text-left px-5 py-4 flex items-start gap-3.5 transition-colors hover:bg-surface-container-low ${
                  item.read ? 'bg-surface-container-lowest' : 'bg-surface-container-low/60'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.badgeClass}`}
                >
                  <span className="material-symbols-outlined text-[18px]">{meta.icon}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-on-surface-variant">
                      {meta.label} · {item.timestamp}
                    </span>
                    {!item.read && (
                      <span className="text-[11px] font-semibold text-secondary">Unread</span>
                    )}
                  </div>
                  <p className="text-[14px] font-semibold text-on-surface mt-0.5 leading-snug">
                    {item.title}
                  </p>
                  <p className="text-[13px] text-on-surface-variant mt-1 leading-relaxed">
                    {item.body}
                  </p>
                  {item.targetTab && (
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary mt-2">
                      <span>Open {capitalizeTab(item.targetTab)}</span>
                      <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function capitalizeTab(tab: TabId): string {
  return tab.charAt(0).toUpperCase() + tab.slice(1);
}

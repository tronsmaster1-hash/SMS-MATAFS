/**
 * TaleemERP Master Authentication Lock Configuration
 *
 * Super Admin sign-in is strictly locked to MASTER_SUPER_ADMIN_GMAIL.
 * Update DEFAULT_MASTER_SUPER_ADMIN_GMAIL below or set VITE_MASTER_SUPER_ADMIN_GMAIL
 * in your environment to bind Super Admin access to a specific Master Gmail.
 */
export const DEFAULT_MASTER_SUPER_ADMIN_GMAIL = 'superadmin.taleem@gmail.com';

const ENV_MASTER_SUPER_ADMIN_GMAIL = import.meta.env.VITE_MASTER_SUPER_ADMIN_GMAIL?.trim();

export function normalizeGmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidGmailAddress(value: string): boolean {
  return /^[^\s@]+@gmail\.com$/i.test(value.trim());
}

export const MASTER_SUPER_ADMIN_GMAIL: string = normalizeGmail(
  ENV_MASTER_SUPER_ADMIN_GMAIL && isValidGmailAddress(ENV_MASTER_SUPER_ADMIN_GMAIL)
    ? ENV_MASTER_SUPER_ADMIN_GMAIL
    : DEFAULT_MASTER_SUPER_ADMIN_GMAIL
);

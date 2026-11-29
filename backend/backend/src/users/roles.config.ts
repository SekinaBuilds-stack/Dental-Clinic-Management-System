// The 8 roles from the SRS (section 4) and what each may do.
// A "permission" is the string a controller asks for with @RequirePermissions('...').

export const ROLES = [
  'Clinic Manager / Admin',
  'Dentist / Doctor',
  'Dental Assistant / Hygienist',
  'Receptionist / Front Desk',
  'Cashier / Billing Officer',
  'Insurance Coordinator',
  'Inventory / Store Officer',
  'Lab Coordinator',
] as const;
export type RoleName = (typeof ROLES)[number];

export const ADMIN_ROLE: RoleName = 'Clinic Manager / Admin';

export const ALL_PERMISSIONS = [
  'patients:create', 'patients:read', 'patients:update',
  'appointments:create', 'appointments:read', 'appointments:update', 'waitlist:manage',
  'emr:read', 'emr:write', 'lab:manage',
  'billing:read', 'billing:write',
  'payments:read', 'payments:write', 'payments:reverse',
  'insurance:read', 'insurance:manage',
  'retail:manage', 'retail:return',
  'inventory:read', 'inventory:manage', 'inventory:consume',
  'reports:view', 'audit:view',
  'admin:users',
] as const;

// STRICTLY from the SRS: section 4 (roles table) and the functional requirements it points to.
// Every line says where it comes from. Nothing is granted "just in case".
//   "patients:read" is given to every role that works on a patient's file or bill, because
//   FR-PAT-004/005 say users search patients and open the profile; without it a record cannot be selected.
export const ROLE_PERMISSIONS: Record<RoleName, readonly string[]> = {
  // "All modules"
  'Clinic Manager / Admin': ALL_PERMISSIONS,

  // "EMR, Scheduler, Billing view": treatment planning, notes, prescriptions, lab orders, odontogram
  'Dentist / Doctor': [
    'patients:read',
    'emr:read', 'emr:write', 'lab:manage',
    'appointments:read', 'appointments:create', 'appointments:update',
    'billing:read',
  ],

  // "EMR assistance, Inventory consumption": chairside support, clinical data entry, material usage
  'Dental Assistant / Hygienist': [
    'patients:read',
    'emr:read', 'emr:write',
    'inventory:consume',
  ],

  // "Registration, Scheduler, Billing, Sales"; "no clinical detail access" (so no emr:* and no lab:*)
  'Receptionist / Front Desk': [
    'patients:create', 'patients:read', 'patients:update',
    'appointments:read', 'appointments:create', 'appointments:update', 'waitlist:manage',
    'billing:read', 'billing:write',
    'retail:manage', 'retail:return',
  ],

  // "Billing, Payments": bills, payment recording, receipts, day book, reversals
  'Cashier / Billing Officer': [
    'patients:read',
    'billing:read', 'billing:write',
    'payments:read', 'payments:write', 'payments:reverse',
  ],

  // "Payments / Insurance": insurance claims, status tracking, co-pay calculation
  'Insurance Coordinator': [
    'patients:read',
    'payments:read',
    'insurance:read', 'insurance:manage',
  ],

  // "Inventory & Procurement": stock entry, GRN, purchase orders, reorder and expiry management
  'Inventory / Store Officer': ['inventory:read', 'inventory:manage'],

  // "Clinical EMR / Lab Orders": lab order tracking, send/receive status, cost tracking
  'Lab Coordinator': ['patients:read', 'lab:manage'],
};

export function isRole(value: unknown): value is RoleName {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Permissions for a role name; an unknown or empty role gets nothing. */
export function permissionsFor(role: string | null | undefined): string[] {
  return isRole(role) ? [...ROLE_PERMISSIONS[role]] : [];
}

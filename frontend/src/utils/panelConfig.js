const RAW_PANEL = (import.meta.env.VITE_PANEL || 'user').trim().toLowerCase();

const PANELS = {
  user: {
    key: 'user',
    role: 'customer',
    labelKey: 'userPanel',
    defaultTitle: 'User Panel',
  },
  admin: {
    key: 'admin',
    role: 'admin',
    labelKey: 'adminPanel',
    defaultTitle: 'Admin Panel',
  },
  management: {
    key: 'management',
    role: 'worker',
    labelKey: 'managementPanel',
    defaultTitle: 'Management Panel',
  },
};

/**
 * Decides which panel website this deployment runs (via VITE_PANEL=user|admin|management).
 */
export const ACTIVE_PANEL = PANELS[RAW_PANEL] || PANELS.user;

// Option lists used by the admin form. Values must match backend/constants/options.js.
export const EDUCATION_LEVELS = ['10th', '12th', 'Diploma', 'UG', 'PG', 'PhD'];
export const PROVIDER_TYPES = ['government', 'private', 'psu', 'international', 'university', 'other'];
export const SCHOLARSHIP_CATEGORIES = ['open', 'sc', 'st', 'obc', 'vjnt', 'sbc', 'ews', 'minority'];
export const SCHOLARSHIP_GENDERS = ['male', 'female'];

export const titleCase = (value: string) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : value;

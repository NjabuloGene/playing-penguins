// Demo accounts are for local development only.
// DELETE this file (and the demo bits in Header/App/LoginView/ApplyView) before going live.
export const DEMO_ENABLED = import.meta.env.DEV;

export const DEMO_PASSWORD = 'Demo1234!';

export const DEMO_ACCOUNTS = [
  { label: 'Parent (Mrs. Khumalo)', email: 'parent@demo.co.za' },
  { label: 'Teacher (Miss Mokoena)', email: 'grade1@playingpenguins.co.za' },
  { label: 'Principal (Mrs. Nkosi)', email: 'admin@playingpenguins.co.za' }
];

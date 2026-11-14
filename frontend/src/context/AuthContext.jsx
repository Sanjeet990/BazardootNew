/**
 * Migrated to Zedux Atomic State Management (@zedux/react)
 * Context API has been completely replaced with Zedux atoms.
 */
export { authAtom, useAuth } from '../atoms/authAtom';

export function AuthProvider({ children }) {
  return children;
}

export { useAuth as default } from '../atoms/authAtom';

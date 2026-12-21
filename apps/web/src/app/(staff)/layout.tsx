import { AppShell } from '@/components/layout/AppShell';

import './staff.css';

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
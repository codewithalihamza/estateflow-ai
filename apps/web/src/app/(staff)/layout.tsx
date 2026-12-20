import { AppShell } from '@/components/shell/AppShell';

import './staff.css';

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
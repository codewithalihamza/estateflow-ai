import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'One Inbox | EstateFlow AI',
  description: 'Intelligent real-estate inbox for classification, extraction, and staff drafts',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
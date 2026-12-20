import { redirect } from 'next/navigation';

/** Legacy URL — send users to the dedicated queue page. */
export default function InboxIndexPage() {
  redirect('/inbox/queue');
}
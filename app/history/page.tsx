import { HistoryPage } from "@/components/history/history-page";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { getUserHomeSnapshot } from "@/lib/user-progress";
import { listTypingRecordsForUser } from "@/lib/typing-records";

export default async function HistoryRoutePage() {
  const user = await getCurrentUser();
  const initialRecords = user ? await listTypingRecordsForUser(user.id) : [];
  const snapshot = user ? await getUserHomeSnapshot(user.id) : null;

  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader user={user} />
      <HistoryPage initialRecords={initialRecords} snapshot={snapshot} isAuthenticated={Boolean(user?.id)} />
    </main>
  );
}

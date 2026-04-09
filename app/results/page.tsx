import { ResultsPage } from "@/components/results/results-page";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { getTypingRecordByIdForUser } from "@/lib/typing-records";

export default async function ResultRoutePage({ searchParams }: { searchParams: { recordId?: string } }) {
  const user = await getCurrentUser();
  const record = user?.id && searchParams.recordId
    ? await getTypingRecordByIdForUser(user.id, searchParams.recordId)
    : null;

  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader user={user} />
      <ResultsPage recordId={searchParams.recordId} initialRecord={record} />
    </main>
  );
}

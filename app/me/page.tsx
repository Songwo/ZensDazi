import { AccountCenter } from "@/components/account/account-center";
import { SiteHeader } from "@/components/site-header";
import { getUserCenterSnapshot } from "@/lib/account-center";
import { requireUser } from "@/lib/auth";

type MePageProps = {
  searchParams?: {
    welcome?: string;
  };
};

export default async function MePage({ searchParams }: MePageProps) {
  const user = await requireUser();
  const snapshot = await getUserCenterSnapshot(user.id);

  return (
    <main className="min-h-[100dvh] pb-12">
      <SiteHeader user={snapshot.user} />
      <AccountCenter snapshot={snapshot} welcome={searchParams?.welcome === "1"} />
    </main>
  );
}

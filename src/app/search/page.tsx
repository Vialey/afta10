import { liveCards } from "@/components/LiveResults";
import { shopSummaries } from "@/lib/ratings";
import { SearchResults } from "@/components/SearchResults";
import { recordMiss, searchLive } from "@/lib/liveSearch";

export const metadata = { title: "Search" };
export const dynamic = "force-dynamic";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const query = q.trim().slice(0, 100);
  const live = query ? await searchLive({ q: query }).catch(() => []) : [];
  // Searches that find nothing in real shops tell staff which shops to bring on and which local words to add.
  if (query && live.length === 0) await recordMiss(query);
  const ratings = await shopSummaries(live.map((r) => r.profile.userId));
  return <SearchResults key={query} q={query} live={liveCards(live, ratings)} />;
}

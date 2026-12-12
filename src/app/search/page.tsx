import { SearchResults } from "@/components/SearchResults";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  return <SearchResults key={q} q={q.trim()} />;
}

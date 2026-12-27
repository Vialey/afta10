import { notFound } from "next/navigation";
import { liveCards } from "@/components/LiveResults";
import { shopSummaries } from "@/lib/ratings";
import { SearchResults } from "@/components/SearchResults";
import { getCategory } from "@/lib/data";
import { searchLive } from "@/lib/liveSearch";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: getCategory(slug)?.name ?? "Category" };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) notFound();
  const live = await searchLive({ category: category.slug }).catch(() => []);
  const ratings = await shopSummaries(live.map((r) => r.profile.userId));
  return <SearchResults key={slug} category={category.slug} live={liveCards(live, ratings)} />;
}

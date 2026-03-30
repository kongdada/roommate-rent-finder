import { ResultsPanel } from "@/components/results-panel";

export default async function SearchResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResultsPanel searchId={id} />;
}

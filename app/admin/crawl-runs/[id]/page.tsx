import { CrawlRunDetailPanel } from "@/components/crawl-run-detail";

export default async function CrawlRunDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CrawlRunDetailPanel runId={id} />;
}

export async function loadPopularityContent() {
  const { PopularityContent } = await import("../components/PopularityContent");
  return PopularityContent;
}

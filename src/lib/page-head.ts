/** Head tags for signed-in pages: own title and description, kept out of search results. */
export function pageHead(title: string, description: string) {
  const full = `${title} — ForwardFlow`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}

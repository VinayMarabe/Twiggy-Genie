export const metadata = (title: string, description: string) => ({
  meta: [
    { title: `${title} · Twiggy Genie` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · Twiggy Genie` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});

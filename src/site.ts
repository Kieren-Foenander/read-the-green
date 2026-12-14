export const site = "https://readthegreengame.com";

interface Page {
  title: string;
  description: string;
  shareTitle: string;
  shareDescription: string;
}

/** Tells search engines and link previews what one page is and where it lives. */
export const pageHead = (path: "/" | "/about", page: Page) => ({
  meta: [
    { title: page.title },
    { name: "description", content: page.description },
    { property: "og:url", content: `${site}${path}` },
    { property: "og:title", content: page.shareTitle },
    { property: "og:description", content: page.shareDescription },
  ],
  links: [{ rel: "canonical", href: `${site}${path}` }],
});

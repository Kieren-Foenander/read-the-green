import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import styles from "../../style.css?url";

const site = "https://read-the-green.kfoenander98.workers.dev";

const description =
  "One green a day, three putts. Read the slope, pick your line and see how you rank. Free in your browser with no account.";

// Keep in step with the <head> of index.html, which only supplies the body markup here.
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { title: "Read the Green · A daily putting game" },
      { name: "description", content: description },
      { name: "theme-color", content: "#f8f6ee" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Read the Green" },
      {
        name: "apple-mobile-web-app-status-bar-style",
        content: "default",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${site}/` },
      { property: "og:title", content: "Read the Green" },
      {
        property: "og:description",
        content: "One green a day. Three putts. How close can you get?",
      },
      // Link previews need an absolute image address.
      { property: "og:image", content: `${site}/og.png` },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "canonical", href: `${site}/` },
      { rel: "stylesheet", href: styles },
      { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  component: Document,
  notFoundComponent: () => (
    <main style={{ placeContent: "center", textAlign: "center" }}>
      <h1>Out of bounds</h1>
      <p>
        <a href="/">Back to the green</a>
      </p>
    </main>
  ),
});

function Document() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}

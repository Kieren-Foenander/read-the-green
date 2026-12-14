import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import styles from "../../style.css?url";
import { site } from "../site";

// What every page shares. Each route adds its own title, description and address.
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { name: "theme-color", content: "#f8f6ee" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Read the Green" },
      {
        name: "apple-mobile-web-app-status-bar-style",
        content: "default",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Read the Green" },
      // Link previews need an absolute image address.
      { property: "og:image", content: `${site}/og.png` },
      {
        property: "og:image:alt",
        content: "Read the Green, a daily putting game",
      },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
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

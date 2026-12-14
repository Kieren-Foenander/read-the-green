import { createFileRoute } from "@tanstack/react-router";
import { memo, useEffect } from "react";
import { markup } from "../markup";
import { pageHead } from "../site";

// Keep in step with the <head> of index.html, which only supplies the body markup here.
export const Route = createFileRoute("/")({
  head: () =>
    pageHead("/", {
      title: "Read the Green · A daily putting game",
      description:
        "One green a day, three putts. Read the slope, pick your line and see how you rank. Free in your browser with no account.",
      shareTitle: "Read the Green",
      shareDescription: "One green a day. Three putts. How close can you get?",
    }),
  component: Game,
});

const Markup = memo(() => (
  <div
    style={{ display: "contents" }}
    dangerouslySetInnerHTML={{ __html: markup }}
  />
));

function Game() {
  // The game reads and drives the DOM as soon as it loads, so it starts after hydration.
  useEffect(() => {
    if (!import.meta.env.SSR) void import("../../main.js");
  }, []);

  return <Markup />;
}

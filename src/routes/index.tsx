import { createFileRoute } from "@tanstack/react-router";
import { memo, useEffect } from "react";
import { markup } from "../markup";

export const Route = createFileRoute("/")({ component: Game });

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

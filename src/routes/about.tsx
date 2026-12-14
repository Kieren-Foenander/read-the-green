import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "../site";

export const Route = createFileRoute("/about")({
  head: () =>
    pageHead("/about", {
      title: "How to play Read the Green, a free daily golf game",
      description:
        "Read the Green is a free daily putting game. Everyone gets the same 3D green and three putts. How to play, how scoring works and what is stored.",
      shareTitle: "How to play Read the Green",
      shareDescription:
        "A free daily putting game. Everyone gets the same green and three putts.",
    }),
  component: About,
});

function About() {
  return (
    <div className="page">
      <main>
        <a className="brand" href="/">
          <img className="logo" src="/icon.svg" alt="" />
          Read the Green
        </a>
        <h1>A daily putting game</h1>
        <p>
          Read the Green is a free golf game you play in your browser. Each day
          brings one new 3D green and three putts. Everyone in the world gets
          the same ones, so you can see how your read compares.
        </p>
        <img
          className="shot"
          src="/screenshot-wide.png"
          width="1280"
          height="800"
          alt="A sloping green with a grid over it and the ball lined up for a putt"
        />
        <a className="play" href="/">
          Play today’s green
        </a>

        <h2>How to play</h2>
        <ol>
          <li>
            <b>Read the slope.</b> The grid bends with the ground. Overview
            shows the whole green from above.
          </li>
          <li>
            <b>Pull back from the ball.</b> Down adds power. Pull left to aim
            right, and right to aim left.
          </li>
          <li>
            <b>Press Putt.</b> The dotted line shows where the ball starts, not
            how it breaks. Work out the rest yourself.
          </li>
        </ol>
        <p>
          On a keyboard, the arrow keys set aim and power, Enter putts and
          Escape starts over.
        </p>

        <h2>How scoring works</h2>
        <p>
          Holing a putt scores 100. A miss scores by how close the ball finishes
          to the cup for the length of the putt. The fringe and the rough cost
          you points, and running off the course scores 0. Three putts make a
          round out of 300.
        </p>

        <h2>Questions</h2>
        <h3>When does the new green open?</h3>
        <p>At midnight, your local time.</p>
        <h3>Can I play more than once a day?</h3>
        <p>
          You get one try at the daily green. Practice has more than 200 other
          greens, and you can play them as often as you like.
        </p>
        <h3>Does it cost anything, or need an app or account?</h3>
        <p>
          No. It’s free and runs in any modern browser on a phone or computer.
          You can also add it to your home screen.
        </p>
        <h3>How does the ranking work?</h3>
        <p>
          Your score is compared with everyone else who finished that day’s
          green. The server plays your putts again to work out the score.
        </p>

        <h2 id="privacy">Privacy</h2>
        <p>
          Your settings and history stay on your device. Daily scores are saved
          against an anonymous cookie, which also keeps your streak. Cloudflare
          Web Analytics counts visits, without cookies, so we know which links
          people arrive from. There are no ads.
        </p>
        <a className="play" href="/">
          Play today’s green
        </a>
      </main>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";

const title = "Privacy policy | VoltFleet Optimizer";
const description =
  "What the VoltFleet Optimizer phone app and this website collect, who receives it, and how to delete your account.";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

const sections: { heading: string; body: string[] }[] = [
  {
    heading: "What stays on your phone",
    body: [
      "Your vehicles, delivery orders, planning rules and plans are stored only on the phone you use. They are not sent to us and we cannot see them. Removing the app removes them.",
    ],
  },
  {
    heading: "Your account",
    body: [
      "An account is optional. It is needed only to draw routes on real roads and list the turns.",
      "If you sign in with email, we store your email address and a protected form of your password. If you sign in with Google, we receive and store your email address, name and profile picture from Google.",
      "Accounts are stored by Lovable Cloud, which hosts the app's backend for us.",
    ],
  },
  {
    heading: "Road routes and navigation",
    body: [
      "When you are signed in and pick a vehicle on the Map, the map positions of that vehicle's stops are sent through our server to Google Maps Platform to work out the road route. We do not keep them.",
      '"Navigate in Google Maps" hands the stops to the Google Maps app on your phone. Google handles them under its own privacy policy.',
    ],
  },
  {
    heading: "No ads, no tracking in the app",
    body: [
      "The phone app shows no ads and does not track you across other apps or websites. We do not sell your data.",
    ],
  },
  {
    heading: "Deleting your account",
    body: [
      "In the app, open Settings, then Account, then Delete account. Your account, including your email address and any name and picture from Google, is deleted straight away and cannot be restored.",
      "Fleet data on your phone is not tied to your account. Remove the app to clear this phone's fleet data.",
    ],
  },
];

function PrivacyPage() {
  return (
    <main className="bg-background text-foreground min-h-screen px-4 py-12">
      <article className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight">Privacy policy</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          VoltFleet Optimizer. Last updated 19 December 2026.
        </p>

        {sections.map((section) => (
          <section key={section.heading} className="mt-8">
            <h2 className="text-xl font-semibold">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="mt-3 leading-7">
                {paragraph}
              </p>
            ))}
          </section>
        ))}

        <p className="mt-3 leading-7">
          Without the app, you can{" "}
          <Link to="/delete-account" className="text-primary underline">
            delete your account on this website
          </Link>
          .
        </p>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">This website</h2>
          <p className="mt-3 leading-7">
            This website uses Lovable's visitor analytics. It uses no cookies, stores nothing on
            your device, doesn't keep IP addresses and doesn't identify visitors. Lovable collects
            this data for us.{" "}
            <a className="text-primary underline" href="https://lovable.dev/privacy">
              Lovable's privacy policy
            </a>{" "}
            explains how it handles it.
          </p>
          <p className="mt-3 leading-7">
            It records the pages visited, where visitors came from, their country, browser,
            operating system and device type, how long they stay, how fast pages load, errors, and
            which buttons and links are clicked. Detailed data is kept for 90 days and daily
            summaries for a year.
          </p>
          <p className="mt-3 leading-7">
            We record clicks and other actions for every visitor, unless your browser sends a Global
            Privacy Control signal. We count basic visit statistics for every visitor: pages
            visited, time on page, page speed and errors. This uses no cookies and doesn't identify
            you.
          </p>
          <p className="mt-3 leading-7">
            Our hosting provider sets one strictly necessary cookie. It makes sure every page you
            load comes from the same version of the site. It holds no information about you and
            expires within 7 days.
          </p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">Contact</h2>
          <p className="mt-3 leading-7">
            For privacy questions, use the developer contact shown on the app's page in the App
            Store or Google Play.
          </p>
        </section>
      </article>
    </main>
  );
}

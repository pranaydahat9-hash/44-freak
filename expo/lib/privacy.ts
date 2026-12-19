/** The privacy policy shown inside the app. Keep it in step with the web page at /privacy. */
export const privacyUpdated = "19 December 2026";

export const privacySections: { heading: string; body: string[] }[] = [
  {
    heading: "What stays on your phone",
    body: [
      "Your vehicles, delivery orders, planning rules and plans are stored only on this phone. They are not sent to us and we cannot see them. Removing the app removes them.",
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
    heading: "No ads, no tracking",
    body: [
      "The app shows no ads and does not track you across other apps or websites. We do not sell your data.",
    ],
  },
  {
    heading: "Deleting your account",
    body: [
      "Open Settings, then Account, then Delete account. Your account, including your email address and any name and picture from Google, is deleted straight away and cannot be restored.",
      "Fleet data on this phone is not tied to your account. Remove the app to clear this phone's fleet data.",
      "Without the app, you can delete your account at https://route-rover-fleet-planner.lovable.app/delete-account.",
    ],
  },
  {
    heading: "Contact",
    body: [
      "For privacy questions, use the developer contact shown on the app's page in the App Store or Google Play.",
    ],
  },
];

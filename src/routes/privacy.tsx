import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalHead } from "@/components/LegalPage";

export const Route = createFileRoute("/privacy")({
  head: () => legalHead("Privacy Policy", "How ForwardFlow collects, uses and protects your data."),
  component: () => (
    <LegalPage title="Privacy Policy" updated="December 2026">
      <h2>What we collect</h2>
      <ul>
        <li>Phone number (for sign-in), name, optional email and profile photo.</li>
        <li>Your Telegram session, stored encrypted, used only to run your rules.</li>
        <li>Your rules and a short forwarding log (status, time, message ID).</li>
      </ul>
      <h2>What we don't do</h2>
      <ul>
        <li>We do not sell your data.</li>
        <li>We do not store full message content beyond what is needed to forward it.</li>
      </ul>
      <h2>Payments</h2>
      <p>Payments are handled by Razorpay. We never see your card or UPI details.</p>
      <h2>Sign-in and connected services</h2>
      <p>We use Telegram to verify your number and run the forwarding rules you create. Telegram receives the connection requests and messages needed for these actions. Our hosting and server providers process account details, encrypted sessions, rules and activity records to provide the service.</p>
      <p>Your browser saves the sign-in session so you can stay logged in. Signing out removes that saved session. This is separate from visitor analytics.</p>
      <p>We load fonts from Google Fonts. Your browser connects to Google to download them, which shares connection information such as your IP address with Google.</p>
      <h2>Visitor analytics</h2>
      <p>We use Lovable's analytics to understand how this site is used. It uses no cookies, stores nothing on your device, does not keep IP addresses and does not identify visitors. Lovable collects this data for us. <a href="https://lovable.dev/privacy" className="text-primary underline" target="_blank" rel="noopener noreferrer">Lovable's privacy policy</a> explains how it handles it.</p>
      <p>It records pages visited, where visitors came from, country, browser, operating system and device type, time on page, page loading speed, errors, and clicks on buttons and links. Detailed data is kept for 90 days and daily summaries for a year.</p>
      <p>We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal.</p>
      <p>We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you.</p>
      <h2>Hosting cookie</h2>
      <p>Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.</p>
      <h2>Deleting your data</h2>
      <p>Disconnect Telegram anytime from the app. To delete your account, contact us.</p>
    </LegalPage>
  ),
});

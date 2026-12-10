import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalHead } from "@/components/LegalPage";

export const Route = createFileRoute("/terms")({
  head: () => legalHead("Terms & Conditions", "Terms of use for the ForwardFlow Telegram auto-forwarding service."),
  component: () => (
    <LegalPage title="Terms & Conditions" updated="December 2026">
      <p>By using ForwardFlow you agree to these terms.</p>
      <h2>Service</h2>
      <p>ForwardFlow automatically copies messages between Telegram chats you connect, based on rules you set.</p>
      <h2>Your responsibility</h2>
      <ul>
        <li>You must only forward content you have the right to share.</li>
        <li>You must follow Telegram's Terms of Service. We are not responsible for any action Telegram takes on your account.</li>
        <li>No spam, illegal, or abusive content. We may block accounts that misuse the service.</li>
      </ul>
      <h2>Plans</h2>
      <p>Paid plans run until their end date. When a plan ends, forwarding stops until it is renewed. Your rules are kept.</p>
      <p>New users receive a 3-day trial with up to 25 rules. Premium allows up to 10 rules; Premium Pro allows up to 25. The Pricing page describes the included tools and current published prices.</p>
      <h2>Telegram access and limits</h2>
      <p>You must have access to read a source chat and permission to post in the destination. Telegram restrictions, waiting periods, session changes and service outages can affect forwarding. A paid plan does not remove Telegram's limits.</p>
      <h2>Payments and cancellation</h2>
      <p>Payments are processed by Razorpay. Review the billing period and any recurring-payment terms before confirming a purchase. Contact us for cancellation or payment help, and review the Refund &amp; Cancellation page for refund terms.</p>
      <h2>Availability</h2>
      <p>We aim for 24×7 uptime but do not guarantee uninterrupted service.</p>
      <h2>Changes</h2>
      <p>We may update these terms. Continued use means you accept the updated terms.</p>
    </LegalPage>
  ),
});

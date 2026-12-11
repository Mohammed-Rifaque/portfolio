import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What this site and Rifaq.ai collect, why, and the choices you have.",
};

export default function Privacy() {
  const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
  return (
    <>
      <p className="legal-kicker">Last updated {LEGAL.updated}</p>
      <h1>Privacy policy</h1>
      <p className="legal-lead">
        This page explains what {LEGAL.site} (the portfolio) and Rifaq.ai (the AI assistant at <Link href="/ai">/ai</Link>) collect, why, and
        the choices you have. Both are a personal project run by {LEGAL.owner}, not a company.
      </p>

      <h2>In short</h2>
      <ul>
        <li>The portfolio counts visits without storing your IP address and without advertising trackers.</li>
        <li>Rifaq.ai stores your account and your chats so they are there when you come back.</li>
        <li>Your messages are sent to an AI provider to produce the answer.</li>
        <li>Nothing is sold, and nothing is used for advertising.</li>
        <li>You can delete your chats yourself, and ask for your whole account to be deleted.</li>
      </ul>

      <h2>What is collected</h2>
      <h3>When you visit the portfolio</h3>
      <ul>
        <li>The page viewed, its language, the site you came from, and actions such as opening the resume or a contact link.</li>
        <li>Your approximate location (country and city) as reported by the hosting provider, your device type and your browser. The raw IP address is not stored.</li>
        <li>A random visitor ID, so that repeat visits are not counted as new people. It is not linked to your name or email.</li>
      </ul>
      <h3>When you use the contact form</h3>
      <ul>
        <li>Your name, email address and message, with the page and language you sent it from and your approximate location.</li>
      </ul>
      <h3>When you chat with the assistant on the portfolio</h3>
      <ul>
        <li>Your questions are sent to the AI provider to generate a reply. If you use voice, your browser turns speech into text.</li>
      </ul>
      <h3>When you create a Rifaq.ai account</h3>
      <ul>
        <li>Your name, email address and how you signed in (Google, GitHub, Microsoft, or email and password). Passwords are stored only as a one-way hash.</li>
        <li>Your chats, including messages, attached files and generated answers, plus chat titles, projects and their instructions.</li>
        <li>What you add under Personalise and anything you ask the assistant to remember.</li>
        <li>Your own AI provider key, if you add one, and any connector tokens. These are encrypted before they are stored.</li>
        <li>How many messages you send each day, to apply usage limits, and a log of sign-ins and account changes for security.</li>
      </ul>

      <h2>How it is used</h2>
      <ul>
        <li>To run the site and the assistant, keep your chats available to you, and apply fair-use limits.</li>
        <li>To reply to messages you send through the contact form.</li>
        <li>To understand which pages are useful and to fix problems.</li>
        <li>To keep accounts secure and prevent abuse.</li>
      </ul>
      <p>Your chats are not used to train AI models by this site. Please do not put secrets or sensitive personal information in a chat.</p>

      <h2>Who receives it</h2>
      <p>Information is passed to other services only so the site can work:</p>
      <ul>
        <li><strong>Hosting and database:</strong> Vercel hosts the site and Neon stores the database.</li>
        <li><strong>AI providers:</strong> your messages and attachments are sent to Google (Gemini), or to Groq or OpenRouter when you pick one of their models. If you add your own key, requests are made under your account with that provider and its terms apply.</li>
        <li><strong>Sign-in:</strong> Google, GitHub or Microsoft confirm who you are if you choose them.</li>
        <li><strong>Plugins and connectors:</strong> when a tool is used, the relevant part of your request goes to that service, for example a city name to a weather service, or a request to a connector you added yourself.</li>
        <li><strong>Web search and page reading:</strong> a search query or web address from your request is sent to fetch the result.</li>
        <li><strong>Email:</strong> confirmation emails are sent through Gmail.</li>
      </ul>
      <p>Each of these services handles data under its own privacy policy. Some of them process data outside your country.</p>

      <h2>Shared chats</h2>
      <p>
        If you create a share link for a chat, anyone with that link can read it without signing in. You can stop sharing at any time from the
        chat menu, and the link stops working.
      </p>

      <h2>Cookies and browser storage</h2>
      <ul>
        <li>One cookie keeps you signed in. Sign-in providers may set their own cookies during sign-in.</li>
        <li>Your browser stores preferences such as theme, language and the last model used, and the visitor ID described above.</li>
        <li>There are no advertising cookies.</li>
      </ul>

      <h2>How long it is kept</h2>
      <ul>
        <li>Chats stay until you delete them or your account is removed.</li>
        <li>Account details stay while the account exists.</li>
        <li>Visit statistics and contact messages are kept for as long as they are useful for running the site.</li>
      </ul>

      <h2>Your choices</h2>
      <ul>
        <li>Delete any chat, project or saved memory inside Rifaq.ai.</li>
        <li>Remove your own provider key or a connector at any time in Settings.</li>
        <li>Ask for a copy of your data, a correction, or deletion of your account by writing to {mail}.</li>
      </ul>

      <h2>Children</h2>
      <p>Rifaq.ai is not meant for children under 13, and accounts should not be created for them.</p>

      <h2>Security</h2>
      <p>
        Connections use HTTPS, passwords are hashed, and keys and tokens are encrypted. No system is perfectly secure, so please use a strong,
        unique password.
      </p>

      <h2>Changes</h2>
      <p>This policy may change as the site changes. The date at the top shows the latest version.</p>

      <h2>Contact</h2>
      <p>
        Questions or requests: {mail}. See also the <Link href="/legal/terms">terms and conditions</Link>.
      </p>
    </>
  );
}

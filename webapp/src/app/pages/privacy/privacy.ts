/** The privacy policy (also the App Store "Privacy Policy URL"). */
import { Component } from '@angular/core';
import { CONTACT_EMAIL, TEXT_PAGE_STYLES } from '../support/support';

@Component({
  selector: 'app-privacy-page',
  template: `
    <article class="page narrow card text">
      <h1>Privacy policy</h1>
      <p class="muted">Last updated 14 November 2026. Applies to the AI Swing Analyzer website and iPhone app.</p>

      <h2>In short</h2>
      <ul>
        <li>Your swing video never leaves your phone or browser. Only up to 30 still images from it are uploaded.</li>
        <li>The images and measurements are sent to Anthropic's Claude AI to write your feedback. The app asks before this happens.</li>
        <li>No advertising, no tracking, no selling of data.</li>
        <li>Deleting your account deletes everything linked to it, including the images.</li>
      </ul>

      <h2>What we store</h2>
      <ul>
        <li><b>Account:</b> your email address and a hashed password (we cannot read your password).</li>
        <li><b>Swing images:</b> up to 30 still images per analysis (at most 1280 pixels), taken from your video on your device.</li>
        <li><b>Analysis data:</b> the body positions found in the images, the measurements, the score and the AI feedback.</li>
        <li><b>Chat:</b> the messages you write to the AI coach and its answers.</li>
        <li><b>Purchases:</b> the date, the number of credits and the payment provider's reference. Payment details are handled by Stripe (website) or Apple (app) and never reach us.</li>
        <li><b>Error logs:</b> technical details when something fails, linked to your account so we can fix it. No images.</li>
        <li><b>Abuse protection:</b> a short-lived counter per account, and per IP address for login and sign-up.</li>
      </ul>
      <p>The website keeps your login in your browser's storage; the app keeps it in the iPhone keychain. There are no analytics or advertising cookies.</p>

      <h2>Who processes the data</h2>
      <ul>
        <li><b>Anthropic</b> (USA), the Claude AI: receives the still images, the measurements and your chat messages to write the feedback. Under Anthropic's commercial terms this data is not used to train its models.</li>
        <li><b>Supabase</b> (EU, London region): database and image storage.</li>
        <li><b>Vercel</b> (EU, London region): runs the website and the server.</li>
        <li><b>Stripe</b>: payments on the website. <b>Apple</b> and <b>RevenueCat</b> (USA): purchases in the iPhone app.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>Until you delete your account (Account page, on the website or in the app). That permanently deletes your account, analyses, images and chat messages. Purchase records may be kept as long as accounting law requires.</p>

      <h2>Your rights</h2>
      <p>Under the GDPR you can ask for a copy of your data, have it corrected or deleted, and complain to your data protection authority (in Denmark: Datatilsynet). The service is not directed at children under 13.</p>

      <h2>Contact</h2>
      <p>AI Swing Analyzer is a project by Kristian Meier, Denmark. Questions about your data: <a [href]="'mailto:' + email">{{ email }}</a>.</p>
    </article>
  `,
  styles: TEXT_PAGE_STYLES,
})
export class PrivacyPage {
  protected readonly email = CONTACT_EMAIL;
}

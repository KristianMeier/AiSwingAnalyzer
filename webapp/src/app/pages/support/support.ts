/** Support: contact, how to film, common questions (also the App Store "Support URL"). */
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_VIDEO_SECONDS, STARTING_CREDITS } from '@ai-swing/swing-core';

export const CONTACT_EMAIL = 'kristiankassoemeier@gmail.com';

/** Shared look for the plain text pages (support, privacy). */
export const TEXT_PAGE_STYLES = `
  .text { line-height: 1.65; color: var(--text-2); }
  h1 { font-size: 1.75rem; color: var(--text); }
  h2 { margin-top: 1.5rem; font-size: 1.15rem; color: var(--text); }
  p, ul { margin: 0.6rem 0 0; }
  li { margin-top: 0.3rem; }
`;

@Component({
  selector: 'app-support-page',
  imports: [RouterLink],
  template: `
    <article class="page narrow card text">
      <h1>Support</h1>
      <p class="muted">Help for the AI Swing Analyzer website and iPhone app.</p>

      <h2>Contact</h2>
      <p>Email <a [href]="'mailto:' + email">{{ email }}</a>. Please include your account's email address and, for a problem with an analysis, roughly when you ran it.</p>

      <h2>How to film your swing</h2>
      <ul>
        <li>Film <b>down the line</b>: stand behind the golfer, looking along the target line, with the camera at hip height.</li>
        <li>Keep the whole body in view, from head to feet, and the camera still (a tripod helps).</li>
        <li>The clip may be at most {{ maxSeconds }} seconds: start just before the takeaway and stop after the finish.</li>
        <li>Good light makes the body easier to find. Clips filmed from the front are not supported yet.</li>
      </ul>

      <h2>Common questions</h2>
      <p><b>What are credits?</b> One credit is one full swing analysis or one message to the AI coach. New accounts start with {{ startingCredits }} credits.</p>
      <p><b>"The golfer is not visible clearly enough".</b> The body was not found in enough images. Film again with the whole body in view and better light.</p>
      <p><b>"This clip looks filmed from the front".</b> Film from behind, down the target line (see above).</p>
      <p><b>An analysis failed.</b> Open it and choose "Retry AI analysis". A credit used for an analysis that never finishes is refunded automatically when you start your next one.</p>
      <p><b>Does my video get uploaded?</b> No. Only up to 30 still images from it. See the <a routerLink="/privacy">privacy policy</a>.</p>

      <h2>Delete your account</h2>
      <p>On the Account page (website or app), choose "Delete my account". This permanently deletes your account, analyses, images and chat messages.</p>
    </article>
  `,
  styles: TEXT_PAGE_STYLES,
})
export class SupportPage {
  protected readonly email = CONTACT_EMAIL;
  protected readonly maxSeconds = MAX_VIDEO_SECONDS;
  protected readonly startingCredits = STARTING_CREDITS;
}

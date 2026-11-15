# App Store Connect: what to fill in

Everything App Store Connect asks for before a version goes to review, with the answers for AI Swing Analyzer. Open
appstoreconnect.apple.com → Apps → the app. Character limits are Apple's.

## 1. App Information

| Field | Value |
| --- | --- |
| Name (max 30) | AI Swing Analyzer |
| Subtitle (max 30) | Simple golf swing feedback |
| Primary category | Sports |
| Content rights | No third-party content (the tour-pro pictures are our own drawings; YouTube is only linked as a search) |
| Age rating | See section 4 (expected 4+) |

## 2. Version page

**Promotional text** (max 170, can change any time):

> Film your swing from behind and see it next to a tour pro. Simple advice, one clear fix and a practice plan. Try it without an account.

**Description** (max 4000):

> AI Swing Analyzer shows you, position by position, how your golf swing compares with a tour pro, and tells you in plain words what to work on.
>
> HOW IT WORKS
> • Film a swing of up to 3 seconds down the line: from behind you, looking along the target line, with your whole body in view. Or pick a clip from your camera roll.
> • The app finds your body in each frame, on your phone. Your video never leaves the phone; only still images are uploaded.
> • You get a score, your one biggest fix with steps and a drill, what you already do well, and a short practice plan for your next range session.
> • See yourself next to a tour pro at address, top, impact and finish, with body lines drawn on your photo.
> • Ask the AI coach follow-up questions in the chat.
>
> TRY IT FIRST
> You can try one analysis without creating an account. New accounts start with 5 free credits.
>
> CREDITS
> One credit is one full analysis or one chat message. Extra credits are a one-time purchase.
>
> GOOD TO KNOW
> • Only down-the-line clips are supported for now.
> • The measurements come from a single camera and are estimates. The feedback is guidance, not a replacement for a golf coach.
> • The advice is written by Anthropic's Claude AI. You are asked before any images are sent.
> • You can delete your account and all your data in the app at any time.

**Keywords** (max 100, comma-separated): `golf,swing,analyzer,coach,posture,lesson,video,tips,drills,beginner,driver,iron,pro,training,ai`

**Support URL:** `https://ai-swing-analyzer.vercel.app/support`
**Marketing URL:** `https://ai-swing-analyzer.vercel.app`
**Privacy Policy URL:** `https://ai-swing-analyzer.vercel.app/privacy`
**Copyright:** `2026 Kristian Meier`

## 3. Screenshots

Apple requires the **6.9" iPhone** size: 1320 × 2868 or 1290 × 2796 pixels, portrait, 3-10 images, showing the real app. Take them
on an iPhone Pro Max / Plus with the demo account (side button + volume up). Suggested order (the first two matter most):

1. The result top: score ring, headline and your biggest fix.
2. You vs the tour pro: the photos with body lines.
3. What you do well, and the practice plan.
4. The chat with the AI coach.
5. The Analyse screen with "Record swing", or the intro picture.

## 4. Age rating

Answer every content question with **None** / **No**: violence, sexual content, profanity, horror, drugs, alcohol, gambling, medical
information, unrestricted web access, user-generated content (nothing a user writes is shown to others), messaging between users (the
chat is with the AI only), advertising. Expected result: **4+**.

## 5. App Privacy

Privacy Policy URL as above. "Do you collect data from this app?" → **Yes**. For every item below: used for **App Functionality**, **linked
to the user: Yes**, **used for tracking: No**.

| Category → data type | What it is here |
| --- | --- |
| Contact Info → Email Address | The login email (not collected from guests) |
| User Content → Photos or Videos | Up to 30 still images per analysis (the video stays on the phone) |
| User Content → Other User Content | Messages to the AI coach |
| Identifiers → User ID | The account id |
| Diagnostics → Other Diagnostic Data | Error logs and step timings when an analysis fails |
| Other Data → Other Data Types | The body positions and measurements calculated from the images |
| Purchases → Purchase History | Credit purchases (through Apple and RevenueCat) |

Not collected: location, contacts, health, financial info (Apple handles payment details), browsing history, crash data, advertising data, device ID.
Anthropic processes the images and chat messages for us; that is covered above, and the privacy policy names it.

## 6. App Review Information and TestFlight test information

- **Sign-in required:** Yes. Demo account `app-review@swinganalyzer.ai` (ask the owner for the password). It has a finished analysis and 20 credits.
- **Contact:** name, phone and e-mail of the owner.
- **Review notes** (paste):

> You can sign in with the demo account, or tap "Try it now, no account" on the login screen to try the app as a guest (1 free analysis). The demo account already contains a finished swing analysis and 20 credits: open the "My analyses" tab to see the result, the comparison with the tour pro and the AI coach chat. Filming a new swing requires a golf swing filmed from behind the golfer (down the line); clips filmed from the front are rejected with an explanation. Before the first analysis the app asks for permission to send still images to Anthropic's Claude AI. Credits can be bought on the Account tab (consumable in-app purchase, sandbox in TestFlight). Account deletion: Account tab → Delete my account.

- **TestFlight "What to Test":** Tap "Try it now, no account" or log in, then film or pick a down-the-line golf swing (max 3 s) and check the result:
  score, biggest fix, tour-pro comparison with body lines, practice plan and the AI coach chat. Try buying 10 credits on the Account tab (test purchase, no charge).

## 7. Before "Submit for Review"

- A new build with the latest code (EAS workflow TestFlight, see [SETUP.md](SETUP.md)), chosen under **Build** on the version page.
- Tested on a real iPhone via TestFlight: guest, login, record, pick from Photos, analysis, chat, a sandbox purchase, delete account (with a test account).
- Pricing and Availability: Free, the countries you want.
- The in-app purchase `credits_10` is attached to the version (see [PAYMENTS.md](PAYMENTS.md)).
- Export compliance is already answered in `app.json` (`ITSAppUsesNonExemptEncryption: false`).

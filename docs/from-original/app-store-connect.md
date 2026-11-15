# App Store Connect: what to fill in

Everything App Store Connect asks for before the app can be submitted for review, with the answers for
SwingAnalyzer. Open appstoreconnect.apple.com → Apps → SwingAnalyzer (7c3ed8). Character limits are Apple's.

## 1. App Information (left menu → General → App Information)

| Field | Value |
| --- | --- |
| Name (max 30) | **SwingAnalyzer: Golf Swing AI** (28). "SwingAnalyzer" alone is taken. If this is taken too: "SwingAnalyzer Golf Coach" or "Swing Analyzer – Golf AI" |
| Subtitle (max 30) | **Down-the-line swing feedback** (28) |
| Primary category | Sports |
| Secondary category | Health & Fitness (optional) |
| Content rights | "Does your app contain, show, or access third-party content?" → **No** (the tour-pro pictures are our own drawings; YouTube is only linked as a search) |
| Age rating | See section 4 |

The name on the home screen stays "SwingAnalyzer" (from `mobile/app.json`); the App Store name can be longer.

## 2. Version page (left menu → iOS App → 1.0 Prepare for Submission)

**Promotional text** (max 170, can be changed any time without review):

> Film your swing from behind, and SwingAnalyzer compares it with a tour pro at address, top, impact and finish. New accounts get 5 free credits.

**Description** (max 4000):

> SwingAnalyzer measures your golf swing from a short video and shows, position by position, how it compares with a tour pro.
>
> HOW IT WORKS
> • Film a swing of up to 3 seconds down the line: from behind you, looking along the target line, with your whole body in view. Or pick a clip from your camera roll.
> • The app finds your body in each frame, right on your phone. Your video never leaves the phone; only still images are uploaded.
> • Six posture checks: spine tilt and knee flex at address, posture kept to the top and to impact, head movement, and hips towards the ball at impact.
> • You see yourself next to a tour pro at address, top, impact and finish, with the differences explained.
> • An AI coach writes a summary, the most important things to work on, and drills. Ask it follow-up questions in the chat.
>
> CREDITS
> One credit is one full analysis or one chat message. New accounts start with 5 free credits.
>
> GOOD TO KNOW
> • Only down-the-line clips are supported for now.
> • The measurements come from a single camera and are estimates. The feedback is guidance, not a replacement for a golf coach.
> • The analysis is written by Anthropic's Claude AI. You are asked before any images are sent.
> • You can delete your account and all your data in the app at any time.

**Keywords** (max 100, comma-separated, no spaces after commas; words in the name are already indexed):

> golf,swing,analyzer,coach,posture,lesson,video,tips,drills,handicap,driver,iron,pro,training,ai

**Support URL:** `https://swing-analyzer-ai.vercel.app/support`
**Marketing URL:** leave empty (or `https://swing-analyzer-ai.vercel.app`)
**Copyright:** `2026 Kristian Meier`

## 3. Screenshots

Apple requires the **6.9" iPhone** size: **1320 × 2868** or **1290 × 2796** pixels, portrait, 3–10 images. Other
iPhone sizes are generated from these. They must show the real app (no stretched or mocked-up screens).

**How to take them:** install the TestFlight build on an iPhone 15/16/17 Pro Max or Plus (those have the 6.9"/6.7"
size), use the demo account, and press side button + volume up. A smaller iPhone gives the wrong size; then borrow a
Pro Max, or run the build in Expo's cloud iOS simulator (`npx.cmd eas-cli@latest build -p ios --profile preview` with
`"ios": {"simulator": true}`) and take screenshots there.

Suggested five, in this order (the first two matter most):

1. The analysis result: "X of 6 checks in range" with the checks table.
2. You vs the tour pro: the side-by-side pictures with "Differences between the tour pro and you".
3. The AI summary and issues with drills.
4. The chat with the AI coach (ask a real question first, e.g. "How do I keep my spine angle?").
5. The Analyse tab with the "Record swing" button and the filming guide.

## 4. Age rating (General → App Information → Age Rating → Edit)

Answer every content question with **None** / **No**:

| Question | Answer | Why |
| --- | --- | --- |
| Violence, sexual content, nudity, profanity, horror, drugs, alcohol, tobacco, gambling, contests | None / No | Not in the app |
| Medical or treatment information | None | Golf technique only |
| Unrestricted web access | No | The app only opens our own privacy and support pages; YouTube links open in Safari |
| User-generated content | No | Nothing a user writes is shown to other users |
| Messaging and chat | No | The chat is with the AI coach only, not between users |
| Advertising | No | No ads |
| Parental controls / age assurance | No | |

Expected result: **4+**.

## 5. App Privacy (left menu → App Privacy → Get Started)

**Privacy Policy URL:** `https://swing-analyzer-ai.vercel.app/privacy`

"Do you or your third-party partners collect data from this app?" → **Yes**. Then tick these data types. For every
one, answer: used for **App Functionality** only, **linked to the user's identity: Yes**, **used for tracking: No**.

| Category → data type | What it is in SwingAnalyzer |
| --- | --- |
| Contact Info → **Email Address** | The login email |
| User Content → **Photos or Videos** | Up to 30 still images per analysis (the video itself stays on the phone) |
| User Content → **Other User Content** | Messages to the AI coach |
| Identifiers → **User ID** | The account id |
| Diagnostics → **Other Diagnostic Data** | Error logs and step timings when an analysis fails (`app_events`) |
| Other Data → **Other Data Types** | The body positions and swing measurements calculated from the images |
| Purchases → **Purchase History** | Credit purchases in the app (through Apple and RevenueCat) |

Not collected (leave unticked): location, contacts, health, financial info (Apple handles payment details),
browsing or search history, crash data, advertising data, device ID.

Anthropic (the AI) processes the images and chat messages for us; that is still "collected" above, so nothing extra
is needed. The privacy policy names it.

## 6. App Review Information (on the version page, bottom)

- **Sign-in required:** Yes. Username and password are in `.env.demo` in the project folder (created by
  `scripts/create-demo-account.ts`, not in git). Run the script again to get a new password and 25 credits; then
  update the password here.
- **Contact:** your name, phone and `kristiankassoemeier@gmail.com`.
- **Before submitting:** log in to the demo account once and analyse one swing (e.g.
  `pictures/hcp45-golfer-down-the-line.mov` on the website), so the reviewer finds a finished analysis.
- **Notes** (paste and adjust):

> SwingAnalyzer analyses a golf swing filmed from behind the golfer ("down the line"). Because this is hard to do at a desk, the demo account already contains a finished analysis: open the "My analyses" tab to see the result, the comparison with the tour pro, and the AI coach chat (each chat message uses one credit; the account has credits).
>
> To try a new analysis, film any person from behind standing side-on as at address, or pick a down-the-line golf clip from Photos. Clips filmed from the front are rejected with an explanation.
>
> Before the first analysis the app asks for permission to send still images to Anthropic's Claude AI, which writes the feedback. The video itself is never uploaded.
>
> Credits can be bought in the app (Account tab → "Buy 10 credits", a consumable in-app purchase); new accounts start with 5 free credits, and the demo account has 25. Account deletion: Account tab → Delete my account.

## 7. Before you press "Submit for Review"

- A new build with the latest code (`npx.cmd eas-cli@latest build -p ios --profile production --auto-submit` in
  `mobile/`), chosen under **Build** on the version page.
- Tested on a real iPhone via TestFlight: record, pick from Photos, analysis, chat, delete account (with a test account).
- Pricing and Availability: **Free**, the countries you want.
- The in-app purchase `credits_10` is attached to this version (version page → **In-App Purchases and Subscriptions** → add it). Apple reviews it together with the app; see [in-app-purchases.md](in-app-purchases.md).
- Export compliance is already answered in `app.json` (`ITSAppUsesNonExemptEncryption: false`).

## Purchases and review

Credits can be bought in the app with Apple's in-app purchase (see [in-app-purchases.md](in-app-purchases.md)), and
credits bought on the website are usable in the app too. That is allowed (guideline 3.1.3(b)) because the same
credits can also be bought in the app. The app does not link to or mention buying on the website.

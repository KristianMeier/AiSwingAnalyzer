# How it works: one swing analysis, step by step

This follows one analysis from the moment a golfer picks a video until they read the result, and names the file that
does each step.

```
 Phone or browser                         Backend (Vercel)                     Supabase / Claude
 ────────────────                         ────────────────                     ─────────────────
 1 pick a video (max 3 s)
 2 take up to 30 still images
 3 find the body in each image
 4 measure, check the clip
 5 "start an analysis"  ───────────────▶  6 check login and credits
                        ◀───────────────     hand out upload links
 7 upload the images  ──────────────────────────────────────────────────────▶ Storage
 8 "images are uploaded" ──────────────▶  9 check the images
                                          10 measure again (Python)
                                          11 ask Claude  ────────────────────▶ Claude
                                          12 save the result ───────────────▶ Database
 13 show the result     ◀───────────────
 14 chat with the coach ───────────────▶  15 Claude answers, 1 credit
```

## On the device (web app or iPhone app)

**1. Pick a video.** The video is checked: at most 3 seconds, otherwise the message "Videos can be at most 3 seconds
long". The video itself never leaves the device; only still images are sent later.
*Web: `webapp/src/app/pages/home/uploader.ts` → `webapp/src/app/analyse/run-analysis.ts`. iPhone: `mobile/src/lib/analyse.ts`.*

**2. Take still images.** Up to 30 images: 20 spread evenly over the clip, then the rest where the swing is fastest
(top to impact), so impact is not missed. The times come from `baseTimes` and `downswingTimes`.
*`packages/swing-core/src/sampling.ts`*

**3. Find the body.** MediaPipe (a free model from Google, running on the device) finds 33 points on the body in each
image: shoulders, hips, knees, wrists, ears… These are the **landmarks**.

**4. Measure and check.** The measurement code finds the four key frames and the six checks, and stops a clip that
cannot be used before any credit is spent: filmed from the front, or the body not visible.
*`packages/swing-core/src/metrics.ts` — the same code on the web and on the iPhone.*

**5. Start an analysis.** The device asks the backend to create an analysis and says how many images it will send.

## On the backend

**6. Check login and credits, hand out upload links.** The backend checks who is calling (the login token), whether
they have a credit or their free analysis, takes the credit, and returns one **signed upload link** per image.
*`backend/app/api/analyses.py` → `backend/app/services/analyses.py`*

**7. Upload.** The device uploads each image straight to Supabase Storage with its link. The images do not pass
through the backend, because Vercel cannot receive large uploads.

**8–10. Check and measure again.** The device says it is done and sends the landmarks. The backend checks that the
images exist, are real JPEGs and not too big, then runs the measurements again in Python, so the numbers the user
sees are the server's own, not whatever a device sent.
*`backend/app/services/complete.py` and `backend/app/swing_core/metrics.py` — tested to give exactly the same numbers as the TypeScript.*

**11. Ask Claude.** The backend cuts each photo to a box around the golfer, then sends Claude pairs of images (tour
pro and golfer, per position), a few extra frames of the swing, the swing rhythm and the measurements as background.
The audience is a beginner, so Claude is told to use everyday words and never to quote angles or percentages. It
writes a headline and summary, what the golfer does well, **one biggest fix** (what is happening, why it matters,
steps, how it should feel, a drill), smaller tips, a comment per position and a short practice plan. Paid analyses use
Claude's higher effort level. Claude never calculates the numbers; the code does.
*`backend/app/services/claude.py`, `complete.py`, `crop.py`, `tempo.py`, with the instructions in `prompts.py`*

**12. Save.** Result, numbers and landmarks are saved in the database. If only the Claude step failed, the numbers are
kept and the result page offers "Retry AI analysis" without another credit.

## Back on the device

**13. Show the result.** A score ring and headline, the one biggest fix, what the golfer does well, the four
positions next to the tour pro (the golfer's photo cut to the golfer, with body lines drawn on top), smaller tips and
a practice plan. The measurement table is still there, folded away, for the curious.

**14–15. Chat.** Questions to the AI coach go to the backend, which sends the analysis along as context, streams
Claude's answer back word by word, and spends 1 credit per message.
*`backend/app/services/chat.py`, `webapp/src/app/pages/analysis/chat.ts`*

## Trying the app without an account

"Try it now" creates a **guest**: a real user row with a made-up email (`guest-<id>@guest.invalid`) and one credit, so
everything else works unchanged. Creating an account later (`POST /api/auth/upgrade`) gives the same user an email and
password and tops the credits up, so the guest's analyses are kept. Guests are limited to 5 per IP per day, and guests
older than 14 days are deleted with their images.
*`backend/app/api/auth.py`, `backend/app/services/users.py`*

## Payments (separate flow)

- **Website:** "Buy 10 credits" → Stripe's payment page → Stripe calls our backend (a **webhook**) → +10 credits.
  *`backend/app/services/payments.py`*
- **iPhone app:** "Buy 10 credits" → Apple's payment sheet → RevenueCat → webhook to our backend → +10 credits.
  *`backend/app/services/revenuecat.py`*

Credits are only ever added by the backend, after the payment provider confirms the payment.

## The six checks, in plain words

All measured from behind the golfer ("down the line"):

| Check | What it looks at | Why it matters |
| --- | --- | --- |
| Spine tilt at address | How far the upper body leans forward at the start | Too upright or too bent makes a good turn hard |
| Knee flex at address | How much the knees are bent at the start | Athletic, not stiff and not squatting |
| Posture kept to the top | Does the forward lean stay the same up to the top | Standing up or dipping changes where the club goes |
| Head movement to the top | How far the head moves, compared with the feet | A lot of movement makes contact harder |
| Posture kept to impact | Does the forward lean stay the same down to impact | Standing up at impact ("early extension") is a common fault |
| Hips towards the ball at impact | Do the hips move towards the ball | The same fault seen from the hips |

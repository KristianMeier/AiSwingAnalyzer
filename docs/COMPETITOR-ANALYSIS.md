# Competitor analysis: AI golf swing apps (15 November 2026)

What eight competing iPhone apps offer, what they charge, where we are behind and where we are different, and what to
build next. Written for the iPhone app; the website follows the same product.

## How this was made, and what it cannot tell you

- Source: the apps' public **App Store pages on the Danish storefront** (links in section 8), read on 15 November 2026,
  plus two web searches for the apps whose page could not be read in full (SwingX AI, Sportsbox 3D Golf).
- **Not done:** no app was installed or tried, so claims such as "detects 45 swing issues" are the developers' own
  words, not tested. No download numbers or revenue are public.
- **Ratings are weak evidence.** The Danish storefront only counts Danish ratings, so most apps show 5 to 32 ratings.
  Do not read a 5.0 as "better".
- Prices are in DKK as shown on the Danish store, except SwingX AI and Sportsbox, which are US prices in USD.
- Where a page did not say something, the table says "not stated", not "no".

## 1. The eight apps at a glance

| App | Developer | Rating (DK) | Price model | Prices | Last update |
| --- | --- | --- | --- | --- | --- |
| **Swing Profile** | Swing Profile Ltd (NZ) | 4.8 (21) | Subscription, 3 tiers | Elite $7.99/mo or $79.99/yr; Coach $15.99/mo; School $19.99/mo | v15.5.10, days ago |
| **GolfFix AI** | Moais (Korea) | 5.0 (5) | Subscription + free tier with ads | 129 kr/mo, 899 kr/yr | v3.17.1, 4 Nov |
| **V1 Golf** | Interactive Frontiers | 4.3 (10) | Subscription + one-off lesson packs | Plus 89 kr/mo, 699 kr/yr; Advanced 129 kr; packs 89 to 129 kr | v5.17.0, days ago |
| **Swing Coach** | Swing Intelligence (USA) | 4.7 (32) | Subscription | 129 kr/mo, 999 kr/yr | v2.6.1, 1 day ago |
| **GOATY** | Rotary Swing Golf (USA) | none yet | Subscription, 3 tiers | 129, 199 and 349 kr (periods not stated) | v1.0.61, 2 days ago |
| **Golf Boost AI** | Paul Alexandro Inc. | none | Subscription (weekly, monthly, yearly) | ten different products, 17 to 409 kr | **22 May 2024** |
| **SWEE Golf** | SWEE Technologies (Seattle) | none | Subscription | 199 kr/mo, 499 kr/3 mo, 1,299 kr/yr, "Tour Coach" 8,999 kr | v2.1.9, 22 Oct |
| **SwingX AI** | 3314396 Nova Scotia Ltd | 3.0 (2) | Subscription | $6.99/week, $19.99/mo, $69.99/yr | v2.2.3, 22 Jul |
| *Sportsbox 3D Golf* (from search, not in your list) | Sportsbox | about 4.9 iOS (3.6K, third party) | Subscription | US: $15.99 player, $79.99 and $799.99 pro tiers | n/a |
| **Ours** | Kristian Meier | new | **Credit packs, no subscription** | 10 credits for 7 kr (EUR 0.99); 5 free at sign-up | in TestFlight |

Things that stand out:

- **Every competitor is a subscription.** Typical entry price is **89 to 199 kr per month** or **700 to 1,300 kr per year**.
  We are the only one selling small packs.
- **Golf Boost AI is effectively abandoned** (last update May 2024) and has a messy price list; ignore it as a
  threat. The other seven ship updates every one to three weeks, so the bar for activity is high.
- **Only one app offers a real free tier with substance** (Swing Profile: 3 recordings, 5 replays an hour). GOATY gives one free
  analysis and one 20-minute live lesson. We give 5 full analyses, which is generous.
- Ratings in Denmark are tiny for all of them. Nobody has proven they are loved.

## 2. Feature comparison

"Yes" and "no" are from the store text. "?" means the page did not say.

| | Swing Profile | GolfFix | V1 Golf | Swing Coach | GOATY | Golf Boost | SWEE | SwingX | **Ours** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AI body tracking | yes | yes | yes (paid) | yes (body + club) | yes | vague | yes | yes | yes |
| Skeleton shown to the user | yes | ? | yes (paid) | ? | ? | no | ? | ? | **no** |
| Automatic swing detection, hands-free recording | yes | yes | yes (voice "V1 Start") | yes | live | ? | yes | yes | **no** |
| Slow motion and frame-by-frame replay | yes | ? | yes | yes | yes | ? | ? | yes | **no** |
| Drawing tools, swing plane lines | yes (auto plane) | yes (manual) | yes | yes (plane) | yes | no | ? | no | **no** |
| Ball tracking | yes | no | yes (down the line) | yes (detection) | no | no | no | no | **no** |
| Compare with a pro | no (own swings) | yes | yes (largest library) | yes | yes ("GOAT model") | "universal algorithm" | via coach | no | **yes, 4 positions, drawings** |
| Compare your own swings over time | yes | yes | yes | ? | yes | rating over time | yes | no | **no** |
| Face-on and down the line | yes | yes | yes | yes (from v2.0) | yes | ? | yes (both) | ? | **down the line only** |
| Metrics / issues found | plane, sway | **45+ issues** | skeleton | plane, hand path, hips, spine… | one priority fix | rating | **50+ metrics** | frame breakdown | **6 checks** |
| Tempo and rhythm | no | **yes** | no | no | no | no | no | no | **no** |
| Live voice feedback while practising | no | no | no | **yes** | **yes** | no | beta | no | **no** |
| AI chat coach | no | no | no | no | **yes** | no | **yes (Chippy)** | no | **yes (1 credit per message)** |
| Practice plan, drills | no | yes | packs | focus | yes | yes | **yes** | no | drills as YouTube searches |
| Progress report | no | **monthly report** | no | no | GOATScore | rating | trends | no | **no** |
| Real coach (human) | yes | no | **yes** | no | no | no | "expert coach" | no | no |
| Community | chat | yes | no | no | no | yes | no | no | no |
| iPad | yes | yes | yes | yes | yes | yes | no | yes | **no** |
| App languages | 5 | **10** | 1 | 1 | 1 | 1 | 1 | **33** | 1 |
| Ads | no | **yes (free tier)** | no | no | no | ? | yes | ? | **no** |

## 3. What each competitor is really selling

| App | The pitch in one line | Who it is for |
| --- | --- | --- |
| **Swing Profile** | Sensor-free recording that trims, replays, draws the plane and tracks the ball for you | Coaches and serious students (coach and academy tiers) |
| **GolfFix** | A virtual coach: 45+ detected faults, each with an explanation, a fix and a drill; monthly report | Amateurs who want to "fix my slice" |
| **V1 Golf** | The classic video analysis tool, with the largest pro swing library and real coaches | Coach-student pairs; golfers who want to learn from pros |
| **Swing Coach** | "Instant voice feedback on every swing", indoors or outdoors | Practice-heavy golfers who want feedback while swinging |
| **GOATY** | A live AI coach that talks to you, names one priority fix, and chats | Golfers who want a conversation, not numbers |
| **SWEE** | 50+ metrics from two angles, an AI coach and chat ("Chippy"), practice plans, and a premium human coach | Data-minded golfers; the most "AI coach platform" of the set |
| **SwingX AI** | Replay and slow-motion with automatic detection; very simple | Casual users; heavy on aggressive paywall pricing (weekly $6.99) |
| **Golf Boost** | Lessons and a community | Stale; not a real competitor |

## 4. Where we are different (our real advantages)

1. **No subscription.** 10 credits for 7 kr against 89 to 199 kr every month. Many golfers dislike subscriptions;
   "pay only when you analyse" is a clear, honest message none of the eight uses.
2. **Privacy.** Our video never leaves the phone, no ads, no tracking, no location. Their store privacy labels list
   precise location (Swing Profile, GOATY, SWEE), cross-app tracking identifiers (GolfFix, V1, Golf Boost, SWEE) and
   ads (GolfFix, SWEE). We can say this plainly in the listing.
3. **A direct side-by-side with a pro at the four positions, in words.** Others compare swings visually; ours says
   what differs and what to copy. GOATY comes closest ("one priority fix").
4. **Clear and simple.** "X of 6 checks in range" is easier to grasp than 50 metrics.
5. **Generous start:** 5 full analyses, no card needed.

## 5. Where we are behind (what users will expect)

Ordered by how many competitors already have it and how visible it is.

| Gap | Competitors with it | Why it matters |
| --- | --- | --- |
| **No skeleton on the images** (we measure it but only show photos) | Swing Profile, V1 | The most "AI" thing to see, and the landmarks are already saved |
| **No replay of your own clip** (slow motion, scrub) | almost all | It is the basic job of a swing app |
| **No comparison of your own swings over time**, no progress view | 6 of 8 | Reason to come back after the first analysis |
| **No hands-free capture** (we use a 3-second countdown) | 6 of 8 | Recording is the most annoying step on the range |
| **No drawing tools, swing plane lines** | 6 of 8 | Expected by anyone coming from V1 or Swing Profile |
| **Only down the line** | all others handle both | Many golfers film from the front first; we reject it |
| **6 checks only** | GolfFix 45+, SWEE 50+ | Looks thin next to the marketing claims |
| **No tempo number** | GolfFix | Cheap to add and easy to understand (see 7) |
| **No live or voice feedback** | Swing Coach, GOATY | The big 2026 trend |
| **Pro model is four drawings** | V1 has real PGA, LIV and LPGA swings | Credibility; and our reference ranges are not validated |
| **English only** | GolfFix 10, SwingX 33 | Easy win for markets like Denmark |
| **No iPad** | most | Relevant for coaches and for filming from a stand |
| **Drills are YouTube searches** | in-app lessons and plans | Sends users out of the app |

## 6. Money: where the risk is

Three things the competitor pages tell us about our own economics. These are estimates, not measurements.

1. **Our price is far below the market, so margins are thin.** Per credit (1 analysis) we earn roughly:
   7 kr includes 25 % VAT, so about 5.6 kr net; Apple takes 15 % (30 % without the Small Business Program) from that,
   leaving about **4.8 kr per 10 credits, or about 0.48 kr (EUR 0.064) per analysis**. A full analysis sends eight images to
   Claude Sonnet 5.5 plus about 1,500 output tokens, which I estimate at **EUR 0.04 to 0.07**. That is break-even at
   best. **We do not log token usage today, so we do not know.** First task: log `usage` per Claude call and compute
   the real cost per analysis and per chat message.
2. **Do not copy the subscription market blindly, but test a higher price.** A pack of 10 for 7 kr says "cheap";
   a pack of 30 for 39 kr or a "Season pass" may fit better, and an annual option would put us near GolfFix.
3. **Stripe on the website** (about EUR 0.25 + 1.5 %) takes a quarter of a EUR 1 payment. Either raise the web
   price, use bigger web packs, or point web buyers to the app.

## 7. Recommendations

### A. Quick wins (days each, data already exists)

1. **Show the skeleton on the key images** (landmarks are stored for every frame). Highest visual impact for the least work.
2. **"Your number one fix" card** at the top of the result (our issues are already sorted by severity; this is GOATY's best idea).
3. **Tempo from the key frame times** (backswing time : downswing time, the classic 3:1). We have each frame's time in the
   clip and extra frames in the downswing. Caveat: frames are about 0.1 s apart, so show it as a rounded ratio.
4. **Compare two of my analyses** side by side and a score-over-time line. Pure display work.
5. **Log Claude token usage** (section 6). Do this before anything else that costs money.
6. **Danish translation of the app and the listing.** None of the eight offers Danish; it is also the language we write the store texts in.
7. **Allow iPad** (`supportsTablet`), if the layout holds up.

### B. Medium (one to three weeks each)

1. **Replay of your own clip** with slow motion and a scrubber in the app (the video is local, so no upload and no privacy cost), plus "save to Photos".
2. **Hands-free capture**: start recording when the golfer is in position (pose in the camera preview, or a voice command like V1) and trim to 3 s automatically.
3. **Face-on support**: new checks and reference drawings. It removes our biggest rejection message.
4. **Practice plan and in-app drills** instead of YouTube searches: a short weekly plan from the top two issues.
5. **More metrics** (head height, shoulder turn, hip rotation, lead knee) from the landmarks we already collect, as long as each can be explained in one sentence. Aim for about 12, not 50.

### C. Bigger bets

1. **Live or voice feedback** (Swing Coach, GOATY). Needs on-device pose at video speed; the WebView approach will not be fast enough, so it would mean a native pose module.
2. **Licensed real pro swings** to replace the drawings (needs rights, see the Tiger Woods lesson).
3. **Coach mode** (share an analysis with a coach). Only if coaches become a target group; Swing Profile and V1 own that.

### D. Positioning (pick one for the store text)

- **"The honest one":** *No subscription. Your video stays on your phone. Pay only when you analyse.* Fits what we already are, and
  is the opposite of the weekly-paywall apps.
- Support it with proof: a screenshot of the privacy label, and "no ads, no tracking, no location".
- Avoid competing on "50 metrics" or "live AI coach" until we have them; the store reviewers and users will compare.

### E. Suggested order

1. Log token costs, then set the price (section 6).
2. Skeleton overlay, number one fix, tempo, compare two analyses (A1 to A4).
3. Own-clip replay, then hands-free capture (B1, B2).
4. Face-on (B3) and Danish (A6) before the public App Store release.
5. New TestFlight build after each step (from expo.dev, see docs/SETUP.md).

## 8. Sources

App Store pages (Danish storefront unless noted), read 15 November 2026:
[Swing Profile](https://apps.apple.com/dk/app/swing-profile-golf-analyzer/id1039981052?l=da),
[GolfFix](https://apps.apple.com/dk/app/golffix-ai-golf-swing-analyzer/id1586120680?l=da),
[V1 Golf](https://apps.apple.com/dk/app/v1-golf-golf-swing-analyzer/id349715369?l=da),
[Swing Coach](https://apps.apple.com/dk/app/swing-coach-golf/id6739074629?l=da),
[GOATY](https://apps.apple.com/dk/app/goaty-ai-golf-swing-analyzer/id6769055516?l=da),
[Golf Boost AI](https://apps.apple.com/dk/app/golf-boost-ai-swing-analyzer/id839535487?l=da),
[SWEE Golf](https://apps.apple.com/dk/app/swee-golf-ai-swing-analyzer/id1591618831?l=da),
[SwingX AI](https://apps.apple.com/app/id6741211575) (global page; the Danish page was rate limited).

Search results used for Sportsbox 3D Golf and the market overview (third-party sites, some of them affiliate pages, so
treat rankings with care): [Sportsbox listing](https://apps.apple.com/app/id1578921026),
[Adapty paywall page](https://adapty.io/paywall-library/sportsbox-3d-golf/),
[FinalPutt overview](https://finalputt.com/pages/best-ai-golf-swing-analyzers-in-2026),
[Rotary Swing roundup](https://rotaryswing.com/best-ai-golf-swing-analyzer-2026).
Note: FinalPutt is a free browser-based AI swing analysis with no app or account, so it competes with our website, not our app.

## 9. Open questions

- Who is the target golfer: beginner who films at the range, or the data-minded player? The recommendations above fit the first.
- Which markets: Denmark only, or English-speaking markets too? That decides Danish versus more languages.
- Are you willing to raise prices or add a subscription if the real cost per analysis turns out to be close to the price?

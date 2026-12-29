## Premium song-page containment
- [x] Refined song table with subtle frame, balanced columns and cyan active accent; aligned artist video and more-by-artist sections without nested frames. Real artist page verified at 2398/834/430/320px: no section overflow, menu works, bottom controls stay pinned, playback advances and video links open; 37 regression tests passed, preview build OK. Not published.

## Song-page artist music videos
- [x] Added approved published artist videos using existing public metadata and signed thumbnails; real Luxifer 6 video cards and navigation verified at 2398/430px, 36 playback/video-access tests passed, preview build OK

## Artist-only song page
- [x] Show only the selected artist's public songs, excluding mixed discovery queues and duplicate audio; 41 tests passed and real artist-only lists/playback verified at 2398/430/320/834px, preview build OK

## Bottom song-page playback controls
- [x] Bottom controls verified pinned below scrolling content at 2398/430/320/834px; shuffle, repeat, pause/resume and advancing playback passed without page errors

## Selected full-screen song player redesign
- [x] Made the selected player edge-to-edge with an artwork-colored header and highlighted active song; verified 2398px/430px widths, phone table fits, real playback advances, no runtime errors, 32 playback regressions passed
- [x] Add artwork/title header, real Plays and durations table, and artist music rail without altering playback or storage
- [x] Verified real artist songs, Plays/durations, seven-row Show more, song menu, shuffle/repeat, pause/resume and advancing playback at 2398px and 430px; no overflow or runtime errors, 36 regressions passed and preview build OK

# Current presentation updates
- [x] Add finger-following pull up/down gestures to the mobile player handle; real song checks at 393px and 834px verified live movement, tap and pull hide/reveal, uninterrupted progress, 32 regression tests passed and preview build OK
- [x] Attach mobile music/video player to dock and add tap/swipe hide/reveal without stopping playback; real music tested at 393px and 834px with advancing progress while hidden, desktop controls retained at 1440px; 33 regressions passed and preview build OK. Video slide uses the same wrapper; live video hide/reveal was not exercised.
- [x] Move the floating assistant into the search bar; verified one robot inside Home search, chat opening/closing and search navigation at 393px and 1440px; 16 regression tests passed and preview build OK
- [x] Inventory all existing navigation and music/video mini-player buttons before visual-only dock redesign
- [x] Restyle existing dock and mini-player using black glass, silver and blue semantic tokens, preserving controls, routes, state and desktop visibility
- [x] Verified five original navigation entries, eight music control elements and original breakpoint visibility at 320/430/1024/1440px; shuffle, repeat, play/pause and live roster work, no overflow or overlapping bars, no page errors; 33 existing regressions passed and preview build OK
- [x] Arrange artist music videos side by side
- [x] Hide bottom navigation on desktop while retaining phones, tablets and native apps; signed-in desktop 2398px, phone 390px and touch tablet 1366px verified with matching player spacing

# Roadmap

## Home artist information panel
- [x] Add independently scrolling desktop feed and artist information container using existing playback, public artist metadata, favorites and video pages
- [x] Preserve top navigation and mobile playback, with a collapsible desktop panel and phone/tablet drawer
- [x] Verified real song/artist switching, More by artist queue selection, independent scroll positions and continuing playback (5.8s to 7.9s); desktop 2398px and tablet/phone 1024px/390px drawer, loaded artwork, close/reopen, no overflow or page errors; 25 playback/navigation tests passed and preview build OK
- [ ] Owner: publish when ready; no native files or TestFlight build changed

## Vertical stage promotion (Dec 26)
- [x] Reuse connected live-room identities and existing stage photos for a vertical 9:16 host, moderator and guest promo
- [x] Add host-facing Stage Promo preview, local download and gesture-based image sharing to profile stages and Stream Studio without new rooms or database writes
- [ ] Verify selection rules, mobile/desktop preview and PNG export; real multi-person live room depends on connected participants

## Landing page introduction video (Dec 25)
- [x] Compress the supplied full-length vertical video from 112 MB to 13.8 MB and create a lightweight cover
- [x] Add a Meet Tunevio section below the top banner with tap-to-play, sound and native controls; keep the main image loading priority unchanged
- [x] Phone and desktop playback advances with sound enabled; pause/resume works, cover renders, no video download occurs before tapping, no page errors; 18 entry/routing tests pass and preview build is OK
- [ ] Owner: publish when ready; no new iOS build or Build 21 changes

## Homepage LCP (Dec 25)
- [x] Identify the largest homepage element and measure real visitor LCP before changing presentation
- [x] Prioritize the existing hero poster, render headline immediately and defer optional background video until after the poster paints
- [x] Fresh phone/desktop checks show the poster remains LCP at 304ms/268ms even after video playback starts; reduced motion skips the video, Sign In opens the real form, 30 routing tests pass and preview build is OK
- [ ] Publish and collect fresh visitor readings to confirm production p75; existing slow server response time remains outside this presentation-only change

## Native iPhone push and closed-app badges (Dec 24)
- [x] Add official iPhone registration, private device storage, APNs delivery and existing Settings opt-in
- [x] Preserve browser push, shared inbox, badge count and independent live audio
- [x] 46 notification/native regressions, 11 signing tests and 327 existing security checks passed; signed-in phone Settings saves and restores preferences, unsigned push hook returns 401, preview build OK
- [x] Apple APNs key, Key ID and Team ID saved securely; review's service-only test rate-limit issue corrected
- [ ] Owner: enable Push Notifications for com.tunevio.app and replace the GitHub App Store distribution profile; Apple capabilities and profile cannot be verified here
- [ ] Owner: publish, upload a new signed TestFlight build, test delivery while closed and clearing unread badges on a physical iPhone

## TestFlight white startup flash (Dec 16)
- [x] Set the native canvas, iOS window and local fallback to black without changing the Tunevio logo, intro timer or sign-in
- [x] Preserve the window setting during clean native project preparation
- [x] Native preparation and all 24 release/refresh/entry tests passed; generated canvas settings are black, repeated configuration preserves one window setting, and phone/iPad local fallback stays black in light mode; preview build OK
- [ ] Owner: upload a new signed TestFlight build and confirm cold launch on a real iPhone and iPad; native rendering cannot be exercised in this sandbox

## Checkout receipts and external LIVE expiration (Dec 16)
- [x] Keep issued cart receipts valid beyond current creation limits, retaining verified payment, catalog and mode checks
- [x] Shorten external link listings from twelve to three hours and exclude listings at expiration
- [x] 63 focused regressions and 327 security tests passed; controlled guest paid return clears persisted cart, pending/expired returns retain it; mobile Live opens and preview build is OK
- [x] Cached external listings expire locally within five seconds even when refresh fails; expiry boundary tests passed, but no real external broadcast was running for an end-to-end expiry check
- [ ] Owner: publish changes; real Stripe settlement is not exercised in the sandbox

## Web entry logo
- [x] Owner chose all web entry: reuse the official 1.5-second intro whenever the website first opens, not only sign-in; no replay during navigation or second native intro
- [x] Preserve underlying public pages and authentication
- [x] All 16 timing/entry tests passed; desktop and phone show one decoded logo then the page, internal navigation does not replay, native entry retains one intro, and preview build is OK
- [ ] Owner: publish to apply the website intro; no new iOS build required

## Single admin sign-in
- [x] Keep successful admin sessions and route password, Apple and restored-session sign-ins directly to the console
- [x] Hide the admin login card while checking the returned Google session; preserve server authorization and existing member sign-in choices
- [x] Passed 26 account regressions and 321 security checks; the existing admin session reaches Bookings directly from both login pages, signed-out mobile admin login has no horizontal overflow, and preview build is OK. Fresh password/Apple/Google credential entry and physical TestFlight were not exercised; publishing remains pending.

## Google Search Console setup
- [x] Confirm linked Google connection and list verified properties
- [x] Add published-site META verification and correct sitemap origin, retaining existing canonical URLs and robots rules
- [x] Sitemap addresses now use https://tunevio.com, matching canonical URLs and robots.txt (Dec 16)
- [ ] Publish with approval, confirm live verification tag and same-origin sitemap
- [ ] Verify ownership, add root property, re-list access and submit sitemap

## Selected security findings
- [x] Protect purchased audio signing with seller-bound provider-aware references in purchase history and downloads; preserve legacy/R2 providers, paid-only buyer authorization and existing payment records
- [x] Reinforce label ownership grants across direct member/invitation writes and invite acceptance; verify applied functions/triggers and preserve ordinary manager invitations and owner-approved grants
- [ ] Artist activation approval decision: awaiting owner confirmation because admin approval changes the existing Become an Artist feature
- [x] 260 release security tests and 43 focused regression checks passed; preview build OK; four selected findings marked fixed, no other findings changed. Live paid-purchase UI and real-account label invitation flows were not exercised.
- Scope review: read labels.functions create/revoke invites, set/remove members and accept invites plus create_label, has_label_access and accept_label_invite; the shared database guards enforce the selected ownership boundary. Read purchased-track lookup, checkout/confirmation and payment settlement without modifying them. The independent signed-audio reader remains outside the two selected signing findings and was left unchanged. Existing artist activation and its role grant remain unchanged pending the owner's decision.

## Assistant inside the music app
- [x] Explain robot credit usage: displaying the icon is free; AI answers use included model usage, then shared workspace credits
- [x] Hide the floating robot on the public landing page and retain existing app availability and account/tool exclusions
- [x] Verified public landing/login/signup hide the robot and Home opens the assistant at 430px and 1280px; 28 regression tests passed and preview build OK. Publishing and physical TestFlight checks were not performed.

## Center account entry pages
- [x] Remove shared header offset on login/signup and center their cards in the visible viewport; preserve Apple/email authentication
- [x] Split long signup details into compact steps with existing fields and state retained
- [x] Verified zero page/card scrolling and centered cards at 320×568, 375×667, 393×852, 430×932 and 1280×1800; all five signup types fit at every step with backward navigation at 320px/393px/1280px; 21 account regressions passed and preview build OK. Keyboard-constrained screens retain accessible internal overflow. Publishing and physical TestFlight verification were not performed.

## TestFlight placeholder icon
- [x] Identify correct saved Tunevio artwork and add icon regeneration after every native project sync, with Pillow available in both release jobs
- [x] Native preparation generated the supplied Tunevio icon; visually checked the iPhone icon, 14 release/refresh tests and 10 signing tests passed, preview build OK
- [ ] Upload a new signed iOS build and confirm the Tunevio icon in physical TestFlight; requires GitHub/macOS release execution and the owner's iPhone

## Center mobile intro logo
- [x] Keep the existing silent intro logo centered horizontally and vertically without asymmetric safe-area offsets or dropdowns
- [x] Five intro tests passed; browser checks at 320×568, 393×852, 430×932 and 852×393 confirmed exact horizontal/vertical centering, loaded logo and tap dismissal to sign-in. Physical TestFlight verification and publishing remain pending.

## Remove floating 3D welcome decoration
- [x] Remove the floating spheres, artwork tiles and extra logo from the welcome/sign-in entry without changing the background video, account links or native launch reveal
- [x] Verified no floating decoration at 430px and 1280px; welcome video retained, Sign In opens /login with Apple/email controls, no runtime errors, preview build OK, and 29 account/entry tests passed; publishing remains pending

## Short silent native launch reveal
- [x] Add a two-second, tap-dismissible reveal using the supplied Tunevio icon only in the installed app; preserve existing sign-in/Home routing and load the destination underneath
- [x] Thirteen launch/routing tests passed; native cold launch to sign-in, automatic/tap dismissal, no navigation replay, loaded logo and desktop/mobile rendering verified at 393px and 1287px with no runtime errors; reduced motion skips the reveal and the public website stays unchanged; preview build OK
- [ ] Verify the reveal in physical TestFlight; requires publishing the website update and the owner's iPhone

## Restore artwork-first music player
- [x] Restore square cover artwork in expanded and compact music views; move uploaded-video selections to their existing dedicated pages without changing music counting or access rules
- [x] Verified real uploaded video frames and advancing playback at 1287px/430px; real song artwork, compact/full views, retained music queue and reciprocal pause handoff passed without runtime errors. All 27 playback/video-access regressions passed; preview build OK. Physical iPhone testing and publishing were not performed.

## Target-scoped iOS archive signing
- [x] Replace inline target signing with a tested helper; preserve all identities, dependencies and version settings
- [x] Verify signing isolation and release/security regressions: 10 Python signing tests, 11 iOS release/refresh tests and 240 security tests passed; add archive signature/team/profile verification before export
- [ ] Verify real GitHub Xcode archive, distribution signing and upload outcome: run 48958102984 tests the already-synchronized core correction cfaaaa6e for 1.0.3 (3.3); release checks passed, macOS archive job is running. The extracted helper and new archive verification still require repository synchronization and a subsequent workflow run.

## Direct Home navigation
- [x] Point Home buttons, icons and logo links directly to the music homepage, including legacy admin-saved navigation without changing stored rows
- [x] Eleven navigation tests passed; signed-in Home tabs, saved menus and logo destinations verified at 430px and 1280px; guest sitemap opens the real catalog, fresh web visitors retain the landing page; no runtime errors and preview build OK. Not published or physically tested in TestFlight.

## Prepare iOS 1.0.3 (3.3)
- [x] Trigger GitHub workflow on synchronized lovable-sync commit 757f8502; run 48945462704 failed release tests because generated Capacitor config was absent, so upload was skipped
- [x] Generate native discovery before release tests on clean GitHub checkouts; reproduced absent config, regenerated it and passed 45 release/auth tests, 8 signing tests and 240 security tests
- [ ] Retry version 1.0.3 (3.3) after the corrected workflow synchronizes to GitHub and verify actual upload outcome
- [x] Repair Bun hardlinked native plugin refresh after run 48946230790 failed preparation; hardlink/symlink/cached regressions and all 296 release checks passed, with both native plugins discovered
- [x] Inspect native plugin, Capacitor discovery, Swift package linking, existing auth adapter and signing safeguards
- [x] Set version 1.0.3 and build 3.3 in Debug, Release and GitHub workflow; refresh both local native plugins before syncing
- [x] Run release/authentication/signing/security checks: 44 release/auth tests, 8 signing tests and 240 security tests passed; pre-compilation report recorded
- [x] Confirm existing BWFMEDIA-tech/bwfmedia repository received preparation commit 757f8502 on lovable-sync; main remains on the older release
- [ ] Compile and upload a newly signed binary, then test Apple/Google/email on a physical iPhone; requires macOS signing and the owner's device
- [ ] Verify browserless Apple identity compatibility; do not replace the managed broker with an unverified token exchange

## Remove Mic Drop No Co-Sign promotion
- [x] Remove the promotion from Home and the welcome page while preserving other Arena and booking links
- [x] Disable the No Co-Sign event's active Mic Drop schedule without deleting bookings; exact event update returned booking enabled false
- [x] Verify both front pages at 430px and 1280px; promotion absent, no horizontal overflow, preview build OK

## Apple Guideline 4 authentication repair
- [x] Trace existing website OAuth through the managed broker and verify the unchanged Apple provider callback
- [x] Add an isolated AuthenticationServices session for installed iOS apps, retaining existing web and email authentication; iOS sync registers the new plugin
- [x] Validate exact app-return URLs, cancellation and session restoration; 41 authentication/release tests, 8 signing tests and 240 security tests passed; website login/terms guard and old-binary safe failure checked in browser, no runtime errors
- [ ] Verify native Apple credential exchange compatibility before enabling a browserless Apple sheet; provider ownership/audience configuration is not currently inspectable
- [ ] Test Apple, Google, email login, registration and cancellation on a physical iPhone; requires a newly signed binary and the owner's device
- [ ] Publish the association endpoint and website adapter; enable Associated Domains and update the Apple distribution profile before signing the new binary

## Mini video player handoff
- [x] Remove the audio/video switch button without changing playback controls
- [x] Give the shared video a visible mini-player fallback instead of hidden parking when the full player closes
- [x] All 14 player/preview/ownership tests passed; real guest video retained its element, source, title and advancing clock through ten minimize/reopen cycles each at 430px and 1280px with no runtime errors; preview build OK. Physical iPhone verification remains device-dependent.

## Combine historical and current Tunevio work
- [x] Restore November 26 features and Tuesday's saved application files without changing existing accounts, purchases or database state
- [x] Reconcile shared pages with today's native audio, Apple subscriptions, unified video player, discovery and intro updates
- [x] Keep fan payments separate from private artist/Tunevio revenue breakdowns, as confirmed during restoration
- [x] Verify restored storefront, private sales access, profile controls and current player on desktop and mobile; 153 files and 1,022 regression tests passed
- Historical migration SQL remains isolated in test fixtures only. Live migration history was not repaired or replayed because inspection did not identify a unique safe match.

## Home and Discover catalog expansion
- [x] Restrict New Releases to one newest eligible song per artist and include owner-matched profile uploads; 26 distinct artists observed on public Home, 13 tests passed and preview build OK
- [x] Show more real songs, releases and newly joined artists on Home; observed 30 songs, 28 releases and 9 artist cards
- [x] Restore latest joined artist and last-30-days artist discovery; desktop and 430px mobile verified with real catalog data, 10 regression tests passed

## Native iPhone playback and Apple subscriptions
- [x] Add native background playback and lock-screen commands using the shared music queue, preserving stream qualification and live audio independence
- [x] Add StoreKit purchase/restore and server-verified Apple entitlement support while preserving Stripe website checkout
- [x] Generate/sync the iOS project, add native packaging instructions and safety tests; signed-in Billing and unchanged website pricing verified, unauthorized callback returns 401, preview build OK
- [ ] Verify on physical iPhone and Apple sandbox; requires a new signed native build and configured Apple purchase credentials
- [x] Create real Tunevio iOS RevenueCat App Store connection and save its retrieved public appl_ SDK key; supplied V8AKK5Q7AD is an Apple Key ID
- [ ] Configure private Apple purchase credentials, attach Apple products and configure the RevenueCat callback; requires the owner's Apple credentials and RevenueCat settings
- [x] Register and read back all five existing subscription product IDs under the real Tunevio iOS RevenueCat app; no Apple prices or website payments changed
- [ ] Help owner find the In-app purchase key configuration upload and confirm Valid credentials; private .p8 must be uploaded directly to RevenueCat
- [ ] Publish the existing renewal callback before configuring RevenueCat delivery; published endpoint currently returns 404
- [ ] Verify real song playback after the new binary is installed; current preview Home playlists and Charts contain no playable tracks for this check

## Image loading
- [x] Measure visitor speed and inspect real Home artwork/thumbnail requests
- [x] Batch thumbnail signing without changing permissions; release public artwork before private fallback
- [x] 13 signing/artwork tests passed; signed-in Home verified at 1280px and 390px with one video-signing request, visible artwork loaded, no overflow/runtime errors; preview build OK

## Mobile Freestyle video
- [x] Restore both assigned camera subscriptions and inline playback after joining/reconnecting, without stage placement or permission changes
- [x] 28 camera recovery/battle/privacy/placement tests passed; phone challenge page has no overflow or runtime errors; preview build OK
- [ ] Verify live A/B playback on physical phones; requires two connected artists and an active battle, neither available for this check

## Freestyle record privacy
- [x] Restrict raw battle records to hosts/moderators and the owning host; retain limited latest live-stream display state for artists and viewers
- [x] Applied policy confirmed; 35 privacy/voting/isolation tests passed; signed-in challenge page opens without runtime errors and preview build OK

## Freestyle video-box placement
- [ ] Let the host place an accepted matchup into Artist A and Artist B before starting; preserve fixed sides and existing camera permissions
- [ ] Verify both names/photos appear in the boxes and accepted selection stays intact when joining video; physical camera checks remain device-dependent

## Play Freestyle cleanup
- [x] Simplify Play overview to confirmed Freestyle matchups and confirmed live performances; hide empty sections
- [x] Keep invitations, challenge creation and song upload/matchmaking accessible on /play/challenges; retain existing Stream Studio host controls and data connections
- [x] Verify signed-in desktop/430px overview, challenge navigation and song upload entry; no page overflow or runtime errors, preview build OK; no confirmed matchups/current performances available for populated-card verification

## Smooth horizontal card scrolling
- [x] Inspect shared rails and apply native momentum/proximity scrolling with mouse-only drag enhancement
- [x] Verified desktop rail moves on mouse drag without opening cards, mobile proximity snapping and no page overflow; preview build OK; physical-device inertia remains unverified

## Existing artist profile activation
- [x] Reuse the signed-in account for Become an Artist and Go Live activation through a confirmed-email, self-only idempotent role grant; no schema or auth configuration changes
- [x] Prefill profile editors including stage name and primary genre; update only changed fields without new registration or duplicate profiles
- [x] Fifteen activation/preservation/navigation regressions passed; signed-in 390px editor saves unchanged data with zero writes and Artist Info reopens the same saved fields; preview build OK
- [ ] Verify actual role activation on a non-artist device; available test session is admin-only, so its roles were not modified

## Final physical-device Freestyle integration test
- [x] Corrected private-role-row challenge rejection using existing authoritative has_role RPC; no roles/policies changed, 35 regression tests passed; actual device retry still pending
- [x] User confirmed B accepted, both artists appear in the same numbered slot, A received the acceptance notification, and the host sees the accepted matchup; exact next-available numbering and A/B assignment still need observation
- [ ] Confirm host sees accepted matchup and selects it before either artist is brought into the main video boxes; acceptance must not start the battle
- [x] User reported host selection and correct Side A/B feeds with simultaneous cameras/microphones on two physical artist devices, both using mobile Safari; not independently observed
- [ ] Confirm two physical artist devices connect to assigned Side A/B with simultaneous cameras and microphones, host start/end, both live notifications, and completion releases the slot
- [ ] Check denied camera/microphone permissions, connection failure/reconnection, and mobile Safari; await device observations before marking verified

## Pending battle queue regression
- [x] Confirm and fix pending invitations/prepared matches blocking regular queue advancement; keep live battle playback/voting protected
- [x] Verify six new regression cases and existing battle tests; 31 tests passed and preview build OK

## 10-slot Freestyle challenge system
- [x] Enforce separate 10-slot capacity, one outstanding matchup, acceptance and authorized queue controls in the database
- [x] Add artist opponent selection and ten-slot board on Arena; host queue integrates with existing live freestyle video
- [x] Test lifecycle, capacity, permissions and mobile/desktop views; 23 Freestyle tests passed and ten slots render in the signed-in preview; preserve song battles
- [x] Spec alignment: "Select an Artist to Battle" searchable dropdown with photos plus "Send Battle Challenge" button, host Cancel battle control, and live-stage inbox notification; verified on 430px signed-in preview
- [ ] Verify two real connected artist devices and full inbox result flow without interrupting existing streams

## 1v1 Freestyle Battle
- [x] Add a separate adjacent Freestyle section with reference-matched mobile video/voting layout
- [x] Reuse existing room media, profiles and inbox; enforce single votes and timed validated results
- [x] Test deadline, permissions, duplicate voting, results and desktop/mobile navigation without changing existing battles
- [ ] Verify simultaneous real artist cameras/audio and full start/vote/results inbox readback; requires two approved artists connected on separate devices without disturbing the current host session

## 20-slot 1v1 tournament rules
- [x] Enforce one outstanding opponent, atomic 20-slot capacity, and tournament-scoped loser elimination across challenge and direct Arena paths
- [x] Add real filled/available counters, selection locks, and host/admin new-tournament control
- [x] Preserve accepted-matchup launch and transactional acceptance/schedule/result inbox notifications
- [x] Verify applied PostgreSQL migration rules in an isolated database and signed-in desktop/390px counters and locks; host reset control is present
- [ ] Verify real two-artist acceptance/start/finish and inbox delivery end-to-end; existing legacy prepared matchups must be finished/cancelled by their host, and a separate authorized artist session is needed to avoid altering existing battles

## Accepted challenges → Create 1v1 Battle
- [x] Show confirmed matchups with both profiles and genre in the existing Create Battle section; three already-accepted direct matchups linked
- [x] Reuse host scheduling/start, automatically assign sides, and notify both artists
- [x] Guard acceptance, duplicate starts, and remove finished/cancelled entries; 21 regressions passed, preview build OK, real accepted matchup selection verified on desktop/390px mobile
- [ ] Verify a full start/finish and inbox readback with both artists; requires an isolated matchup so existing live sessions are not interrupted

## Audience cannot hear
- [x] Add the missing browser audio-unlock control to profile and Studio video stages; reuse it in audio stages without enabling audience microphones
- [x] Seventeen sound-unlock and microphone/audio regression tests passed; preview build OK and live listing loaded without runtime errors
- [ ] Confirm actual audience listening on phones; requires a separate audience account/device without interrupting the live host

## 1v1 challenge notifications
- [x] Connect direct genre challenges to the existing notification inbox and check notification write failures; restore five missing pending invitations
- [x] Twelve notification/challenge regressions passed; signed-in challenge text and Battle Arena click-through verified

## Mobile push notifications
- [x] Reuse inbox/device storage, opt-in settings, dedicated cache-free messaging worker and server-only VAPID sender
- [x] Existing challenge inbox events feed push; messages/follows/published profile music and authorized Saturday events enqueue push; host/admin announcement action added
- [x] 22 tests: preferences, endpoint security, RFC8291/VAPID encryption and existing regressions; signed-in preference persistence/restoration, 390px layout and unauthenticated callback 401 verified
- [ ] Verify device subscriptions, notification click-through and closed-app delivery; no devices subscribed, so real push remains unverified
- [ ] Publish and verify closed-app delivery on real iPhone (iOS 16.4+) and Android devices — requires devices

## Artist 1v1 Challenge Queue & Host Battle Management (uploaded spec)
- [x] DB: `battle_challenges` table + grants + RLS + duplicate-active-challenge guard + realtime publication + auto-complete trigger when linked match completes
- [x] Server fns: submitChallenge, listMyChallenges, respondChallenge, listHostChallenges, declineChallenge, scheduleChallenge, startChallenge, cancelChallenge — inbox notifications to both artists at each step
- [x] Artist UI: challenge picker (artist search + genre) + my challenges list on /play
- [x] Host UI: "Artist Challenges" panel in Stream Studio with status tabs, schedule/start/decline, realtime sync
- [x] Tests (5 lifecycle tests) + typecheck + build verified; signed-in render verified on /play and /stream-studio

## Logo video intro
- [x] Added animated Tunevio logo reveal as the opening intro video; hero black screen fixed with poster frame

## Host earnings when someone else ends the room
- [x] Calculate the host tier inside the room-closing trigger so an admin cleanup, moderator or automated task records earnings exactly like the host ending it themselves
- [x] Applied as migrations 0064/0065; test room ended with no signed-in user recorded standard tier, $25 pool, $2.50 owed; test rows removed
- [x] Admin console sign-in confirmed: admin account reaches the bookings console with no console errors

## Unified media player
- [x] Consolidate uploaded video and music ownership and remove the competing video modal
- [x] Share Now Playing controls, retain visible queue and preserve existing video engagement
- [x] Verified real video/audio playback, mode switches, seeking, pause/resume, video saves/comments, minimize/reopen, continued video playback across navigation and 390px layout; six tests passed and preview build OK. Track switching updates artwork/title/queue; next source was still loading during the timed check. Physical iPhone background/fullscreen behavior remains unverified.

## Restore artist profile presentation
- [x] Restore the saved cinematic cover, overlapping portrait, large artist name and owner photo controls without reverting other features
- [x] Verified real public profiles on desktop and 390px mobile with loaded photos and no overflow/errors; signed-in owner's photo controls open the existing editor; 14 regression tests passed and preview build OK

## Video, Apple notice and cart consistency
- [x] Align public video reads/signing with effective published-only policies and preserve owner/admin reads; existing live policies already enforce the correct rule, no migration needed
- [x] Route both Apple notice addresses through verified membership refresh with retry and refund tests; both live preview addresses deny unsigned requests
- [x] Share cart identity/limits and verify guest paid return and legacy receipt compatibility; controlled paid receipt clears the guest cart, pending/expired receipts retain it
- [x] Restore TestFlight automation with security checks, temporary signing, background audio configuration and automatic main/native-change trigger
- [ ] Confirm the newly uploaded TestFlight version after repository sync; external GitHub signing and Apple processing have not run against this commit yet
- [ ] Publish website corrections so the HTTPS iPhone app receives them; publishing has not been requested

- Validation: 159 test files and 1,065 tests passed, plus five Apple signing checks; preview build OK, real guest video playback and signed-in owner library verified, cart UI verified with controlled receipt responses. Actual Apple renewal/refund delivery and new binary availability remain external verification steps.

## Arena room listener streams
- [x] Each signed-in listener hearing a host-played room song for 30 unmuted seconds earns one stream (server-checked: live room, on-air song, no host/artist self-plays, one per listener per play, one room at a time)
- [x] Wired into every room player (audience page, now-playing strips, immersive player, battle audio); 17 new tests cover 1 and 20 listeners, early leavers, duplicates and skips
- [ ] Verify in a real live room with two signed-in phones; not possible from the build sandbox
- [ ] Optional: separate "Arena streams" line on the artist dashboard (room streams are already inside the totals)

## Security review, 17 selected findings (Dec 13)
- [x] Fixed 8: upload size bound to the approved size, broadcasts limited to artist/host/admin (external links artist-only), public video links limited to published and approved videos, checkout reminder gives one answer for every outcome (2 findings), visitors learn nothing about rooms that are not live, removing a speaker stops their mic/camera in the room at once, battle round results already guarded on insert
- [x] Closed 8 as intended behavior after review: subscription and Mic Drop confirmation (verified with Stripe before saving), fan-chosen PWYW and tip amounts (bounded), NFC scan counter, play counts, go-live follower announcements, contract links (now 60 seconds instead of 5 minutes)
- [x] Removed speaker rejoining with an old pass: passes no longer carry speaking rights for anyone but the room owner; the app asks for them after joining and the server grants them from the person's current stage standing
- [ ] Test speaking in a real live room with two signed-in phones (speaker joins, is removed, rejoins); not possible from the build sandbox. Anyone with the app already open during publishing must reload once to speak
- Validation: 266 security checks passed (4 new for broadcast roles, 2 new for uploads and video links); visitor view of an ended room checked in the browser. Real R2 upload, live room removal and email sending were not exercised

## Role-based signup eligibility (Dec 13)
- [x] Signup collects the required details and agreements for all five account types
- [x] Host, DJ and label access granted only by administrator approval; artists stay instant; Become an Artist stays open (owner confirmed)
- [x] Member verification page under Settings with status, messages, resubmission and private document upload
- [x] Admin review: start review, approve, request info, reject, suspend, restore, internal notes, documents, history, audit log
- [x] New labels require an approved label application; existing labels unaffected
- [ ] Separate Artist, Host, DJ and Label agreement documents: signup currently points to the Terms of Service; needs the owner's legal text
- [ ] Email to applicants when a decision is made (not built; they see it under Settings, Verification)
- [ ] Real signup with email confirmation and a real admin approval on the published site

## Reference account page layout
- [x] Arrange the five existing animated signup cards in the reference grid, with Tunevio branding and selection checkmarks
- [x] Match sign-in presentation while preserving Apple/email, all signup steps and verification
- [x] Verified desktop/393px/320px layouts, all five selections and entry to existing details; 35 account regressions passed. No publishing or physical TestFlight check performed.

## Legal Center
- [x] Database: legal documents, versions, acceptance records; 8 existing policies listed, 17 new drafts seeded
- [x] Public /legal hub and /legal/$slug pages, footer/sitemap links
- [x] Admin /admin/legal: edit, preview, publish/unpublish, acceptance records
- [x] Draft royalty agreement states 70% Starter / 80% Pro / 90% Label (owner answer)
- [x] Tests: parser + database access rules; added to test:security
- [ ] Payout calculator still uses one 70% artist pool for every plan; changing it to 70/80/90 needs the owner's go-ahead
- [ ] Acceptance prompts inside signup, uploads, Arena entry and checkout: held until the owner publishes the agreements they would reference
- [ ] Owner to supply legal entity name, address, governing state, minimum age, tie-break rule and dispute windows; attorney review of all 17 drafts

## App Review 2.1(a): blank screen at launch (Dec 15)
- [x] App opening shows the supplied rounded-square Tunevio logo without visible spinner or text instead of an empty screen; a failed or slow session check continues to Sign In after 1.5 seconds
- [x] iPhone and iPad support kept (owner answer)
- [x] Checked at iPad size in the browser, including a stalled session check; 8 opening tests pass
- [ ] Owner: publish, run the iOS TestFlight workflow on lovable-sync (version 1.0.3, build 20.0), open it on a real iPad, then resubmit

## 1.5-second app opening
- [x] Cap the saved-session check and native logo reveal at the same 1,500 ms, retaining earlier navigation for fast reads
- [x] All 13 timing/entry tests passed; stalled-session native entry reaches Sign In with the intro dismissed at phone and iPad sizes, no runtime errors, preview build OK. Real network loading and physical-device performance cannot be guaranteed by a timer; publishing remains pending.

## Artist promotional posters (Dec 15)
- [x] Confirm music-inspired black/cyan/blue imagery and approved artist headline, support text and contact label
- [x] Generate square and portrait artwork, place the supplied logo and QR code unchanged, and inspect wording and QR readability; both final QR codes decode to the original supplied contact
- [x] Deliver finished poster images: square 1024×1024 and portrait 1152×1440; full-size and feed-size checks completed

## Native logo before sign-in (Dec 16)
- [x] Use the official rounded-square logo in one static app-only intro, preserving the 1.5-second timer even with reduced motion and fast session navigation.
- [x] All 13 timing/entry tests passed; phone and iPad browser launches show the decoded official logo then Sign In, including reduced motion, with no runtime errors; preview build OK.
- [ ] Owner: publish this web update and confirm the intro on the installed iPhone app; no native files changed.

## Video visibility, booking confirmation, photo flash (Dec 16)
- [x] One public-video rule (published and approved) for lists, direct links, sitemap and playback
- [x] Booking checkout, reopened links and payment confirmation share one set of booking details
- [x] Covers and profile photos never show the previous view's picture
- [ ] Owner: publish, then confirm a real Studio or Block payment shows as confirmed (not testable here)
- [ ] Owner decision: built-in payments need the current self-managed Stripe disconnected first

## Appearance & Playback upgrade (Dec 16)
- [x] Dark, Light and System themes apply across the app at once and are saved; live rooms, Arena, videos, admin, sign-in and the full-screen player stay dark
- [x] Accent colors (five presets plus custom) drive buttons, switches, progress bars and player controls
- [x] Autoplay, Gapless, Crossfade, Remember position, Background playback, Data Saver, Sleep timer and Visualizer act on the shared player
- [ ] Owner decision: equalizer and volume normalization (computer and Android only, not iPhone); lyrics, explicit flags and extra quality tiers need new song data
- [ ] Owner: check Light theme on a real iPhone and report any page that looks off

## 1v1 Freestyle reference style (Dec 17)
- [x] Pill tabs with icons, glowing blue and red artist cards with round photos, joined vote and count boxes, compact queue bar with View Queue
- [ ] Owner: publish, then run one real battle to confirm live cameras and voting in the new look

## App icon unread number (Dec 17)
- [x] The Tunevio icon shows the same unread total as the bell and clears at zero; switch in Settings > Notifications asks the phone for permission
- [x] Home Screen (web) installs: each push carries the unread total so the icon updates while Tunevio is closed
- [ ] Owner: new TestFlight build needed for the App Store app to show the number; test 1, 10, mark all read, reopen on a real iPhone
- [ ] Owner decision: closed-app updates in the App Store app need Apple push set up (Push capability on com.tunevio.app plus an Apple push key); today that app has no closed-app push at all
- [x] Mic Drop Gallery at /mic-drops: branded frames, search, Latest/Trending, sort, admin gallery button, submit link. Views and Featured picks left out by owner's choice (no database change).
- [x] Mic Drops play on the gallery in a Reels-style viewer with like, share and a comment button that opens comments
- [ ] Owner: publish, then play a Mic Drop on a real iPhone and confirm sound starts by itself (not testable here)

## Founding 100 Artists (Dec 17)
- [x] Membership records with permanent numbers 001-100, admin-only approval, revoked numbers retired forever (owner's choice)
- [x] Founding 100 page with counter, members, all 100 numbers and application; admin section; badge beside artist names; one-time invitation for artists
- [ ] Owner: publish, then approve a first artist from Admin > Founding 100 and check the badge on their profile; the invitation pop-up and a real application were not tested with an artist account

## Website and app addresses (Dec 19)
- [x] tunevio.com and www stay the public website with no automatic Sign In; Sign In and Join there open app.tunevio.com
- [x] app.tunevio.com opens Sign In when signed out and the member's dashboard when signed in
- [ ] Owner: in Project Settings > Domains, unset tunevio.com as primary, otherwise app.tunevio.com keeps forwarding to tunevio.com
- [ ] Owner: publish, then check both addresses in a private Safari tab and try Apple sign-in on app.tunevio.com

## Founding 100 for every member type (Dec 21)
- [x] Listeners, DJs, hosts and labels can apply and be approved alongside artists; badge, page, invitation and admin section show each member's type
- [x] Owner confirmed one shared set of 100 numbers across artists, listeners, DJs, hosts and labels
- [x] Each member type shows its own supplied Founding 100 shield (listener, DJ, host, label; artist unchanged)

## Google Play listing (Dec 20)
- [ ] Google Play app icon (512x512), feature graphic (1024x500) and phone screenshots saved to Files
- [ ] Owner: an Android app does not exist yet (only iPhone is built); Play subscriptions need that app plus a Google Play developer account

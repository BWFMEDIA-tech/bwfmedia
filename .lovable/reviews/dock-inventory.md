# Existing dock inventory and visual-only scope

## Before editing
Inspected the actual components and signed-in Home at 320px, 430px, touch tablet 1024px, and desktop 1440px.

Navigation contains five items, in this order:
- Home: `/home`, Home icon.
- Inbox: `/messages`, Inbox icon and existing unread badge.
- Arena: `/play` or the existing confirmed live destination, supplied Arena logo and existing live indicator.
- Watch Now: TV icon, opens the existing live roster sheet, preserves its expanded state.
- Profile: User icon, resolved signed-in artist profile destination and existing active matching.

Navigation remains signed-in-only, visible on phones, touch tablets and native apps, hidden on desktop mouse browsers. No role or destination logic is changed.

Music mini-player contains artwork/title/artist opening Now Playing, Save/Unsave, Shuffle, Previous, Play/Pause, Next, Repeat/Repeat One, elapsed time, seek and duration. Existing tablet/desktop-only volume and Queue stay at their original breakpoint. Full-player controls and menus are untouched.

Video mini-player contains the existing shared video thumbnail, thumbnail/title expand actions, Play/Pause, elapsed time, seek and duration, mobile Close, and desktop Expand/Close. No second media element or player state is introduced.

## Presentation changes
Only global CSS is modified: semantic chrome/glass tokens, blue selected controls, silver labels, focus rings, subtle transitions, and a two-row small-screen music layout preserving the original control order. Existing safe-area offsets and desktop bottom-edge placement are retained. Mobile content and assistant clearance increase to match the taller music bar.

## Verification
Signed-in checks passed at 320×740, 430×932, touch tablet 1024×1366, and mouse desktop 1440×1000. All five original navigation entries and destinations remain. All eight music button elements remain, with Queue and volume retaining their original desktop/tablet-only visibility. Shuffle, repeat, play/pause and Watch Now's live roster were exercised. There was one music mini-player, no horizontal overflow, no overlap with navigation, and no page errors. Screenshots confirmed the chrome/glass styling. The existing playback, media handoff and Home navigation tests passed: 33 tests across four files. Preview reports build OK.

No component handlers or navigation destinations changed; Save, Previous, Next, Queue and video expand/close remain exactly as implemented. Save was not clicked to avoid changing the owner's library. Real native safe-area rendering and real-device video handoff still require an iPhone/iPad check. Nothing was published and no native build was changed.
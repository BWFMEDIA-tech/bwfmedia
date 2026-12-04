# R2 migration: verified first stage, not production cutover

## Phase 2 started December 4, 2026

- Shared audio, video and artwork signing now understands canonical R2 references while retaining legacy reads. Provider identity participates in authorization and cache keys; same-path legacy/R2 twins do not share grants. Failed R2 signing never falls back to legacy storage. R2 cache lifetimes are capped to their actual ten-minute signed links; legacy artwork resizing remains intact.
- Added a copy-only operator runner (`scripts/migrate-r2-copy.ts`) with approved owner-bound manifests and source files restricted to `/tmp/tunevio-r2-migration`. Default mode validates only. Explicit `--copy` uses bounded 64 KiB source streams and immutable conditional PUTs, verifies SHA-256 and byte count on R2 readback, records private proofs, and resumes matching copies without overwrites. Supports files through 5 GiB; multipart for larger files remains unfinished. No catalog update/deletion capability is included.
- A temporary 65 MiB fixture passed validation, private R2 copy/readback and resume; the test object was then deleted and its absence verified. No production media copied or catalog references changed.
- Security gate: 189 tests passed, including new provider-specific authorization and streaming-copy tests. Public-artwork/video-cache focused tests also passed. Preview reports build OK.
- Browser confirmed signed-in TUNEVIO account, populated public Home, real Cake selection and Play-to-Pause state, no JavaScript errors and no horizontal overflow at 430px. Actual audio progress was not captured because the player uses detached Audio; this is not full playback verification. Cake artwork did not render in the detail view, so artwork end-to-end remains unresolved.
- Remaining: secondary discovery/signing paths, store/NFC/event/announcement/recording/purchase readers, account deletion, upload/catalog ownership guards, larger-file multipart, production manifest/copy/reference switch and physical-device checks. Existing uploads and production references still use legacy storage. Phase 2 is started, not complete.

## Confirmed December 4, 2026

- Approved and created `tunevioapp-vault`; managed public access is disabled and no public custom domains exist. `tunevioapp-media` remains for approved published artwork only.
- Existing credentials initially passed bucket reads but object writes/deletes returned 403 AccessDenied. After secure replacement, a real private write, read and delete succeeded. No credentials or signed URLs were logged.
- Set `R2_PRIVATE_BUCKET_NAME` and private-bucket CORS for Tunevio origins, GET/HEAD/PUT, Content-Type/Range/If-None-Match and exposed range/ETag headers. Hosting, DNS, auth, Stripe and LiveKit were not changed.
- Added authenticated private upload preparation, metadata verification, owner previews and staging cleanup. All file bytes upload directly to R2. Metadata is private and client writes are denied. This does not attach files to catalog rows or publish them.
- Conditional PUTs reject replacement with HTTP 412. Presigned URLs are not inherently single-use; deleting a staging object before the PUT expires can allow its creator to recreate orphan bytes. Discarded metadata prevents finalization; cleanup must revisit expired tickets before full rollout.
- Added readback SHA-256/size checks for independently resumable small-file copies. Multipart ETags are not content checksums. The helper rejects files over 64 MiB and does not update catalog references or delete originals. Large-file streaming and an operator orchestration script remain required.

## Live inventory (counts unchanged after pilot)

| Category | Files | Bytes |
| --- | ---: | ---: |
| announcement-media | 13 | 35,941,795 |
| artist-audio | 166 | 1,235,292,535 |
| avatars | 332 | 464,437,477 |
| distribution-assets | 47 | 1,279,825,670 |
| event-flyers | 0 | 0 |
| store-products | 21 | 29,734,772 |
| stream-recordings | 5 | 18,999,856 |
| videos | 45 | 3,605,527,678 |

Total: **629 objects**, roughly **6.67 GB**, all still in legacy storage. These counts are not a per-object migration manifest and do not prove every object is referenced by a current catalog record.

## Verification

Signed-in transport pilot: a temporary PNG and WAV uploaded to private R2, finalized to owner-scoped metadata, fetched byte-for-byte correctly and cleaned up without saving a profile/song. PNG decoded and rendered in the browser. WAV loaded metadata and sought to 2 seconds. Range GET returned 206 and 32 bytes. Duplicate PUT returned 412. Unsigned browser requests were blocked; bucket privacy was independently verified through management reads. A request with no bearer/cookie returned 401 and allocated no upload ticket. Unknown upload IDs were denied.

This is **transport/staging verification**, not end-to-end verification of existing upload screens, paid downloads, video publishing, live recording ingestion or artist catalog writes. Phone/Safari/device flows remain unverified.

## Required before switching existing screens

1. Update every authorization-aware media reader and normalizer to resolve R2 references, including public discovery, resized avatars, store/NFC drafts, event/announcement images, purchases, recordings and deletion. Existing validators currently expect legacy paths/URLs.
2. Connect upload controls only after their readers and domain-write triggers accept finalized owner-bound R2 references. Keep existing atomic song/video usage guards and prevent forged/unfinalized references.
3. Build an operator-only manifest and streaming/multipart copy runner for large files. Verify source/destination hashes, counts, sizes and ownership; apply conditional reference updates with rollback records.
4. Update account deletion and recording file output without changing LiveKit room or billing behavior. Preserve purchased-file rights, retention and shared references.
5. Verify each real screen and purchased playback/download on desktop and physical mobile devices. Production cutover and disabling legacy uploads must wait for these checks.

**Nothing in this stage switches existing upload screens, silently changes their storage provider, moves production files or deletes originals.** R2 media storage does not make Tunevio available when its separate account/database service is paused.
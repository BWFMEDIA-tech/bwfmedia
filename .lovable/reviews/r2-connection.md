# R2 connection foundation

## Confirmed scope

Cloudflare management access is linked. The existing `tunevioapp-media` bucket has managed public access enabled and CORS configured. The user chose **public artwork only**. No existing files, database references, upload screens, playback handlers, authentication, payments or live connections were changed.

The separate S3 access-key credentials are encrypted project secrets. Their operational verification is separate from the management connection verification.

Verification: 20 focused tests and 115 existing security tests pass; preview build is clean. The first S3 credential check returned HTTP 403. After the user replaced the credentials through the secure form, signing the connection check still failed; no credential contents or credential-derived diagnostics were logged. A valid matching S3 key pair is still required before uploads or migration can be verified. No files were uploaded or copied for this check.

## Safety boundaries

- This bucket is public: every object placed in it is accessible without Tunevio authorization if its URL is known. Signing a URL does not remove that access.
- Songs, videos, recordings, merchandise drafts, unreleased artwork and other private files remain in existing protected storage.
- The new server-only adapter checks both managed and custom public access before generating private media read or upload links; public or unverified access is rejected.
- Existing endpoints are unchanged. The dual-reader helper is an integration seam only, not a new public signing/upload endpoint.
- No public-artwork upload endpoint is enabled in this phase. That phase needs exact published-reference checks, immutable keys and a reviewed publication workflow. Publishing a draft directly to this bucket would bypass privacy.
- Signed PUT links alone do not enforce upload size or consume plan quotas atomically. Upload cutover must retain existing allowance checks and database guards and validate object type/size before accepting a saved reference.
- Public access should use a production custom domain before production cutover. The managed r2.dev endpoint is for development and is rate-limited.

## Existing storage integration inventory

| Logical bucket | Existing integration points |
| --- | --- |
| artist-audio | Profile song uploader, upload page, audio signers, track deletion, PWYW purchase/download authorization |
| avatars | Profile photo/editor, profile song covers, PWYW artwork, public-artwork exact-reference signer |
| videos | Video upload/detail cleanup, stream thumbnail upload/signing, batched video signers |
| store-products | Artist store and NFC page uploads, ownership-checked image signing |
| event-flyers | Artist event manager, public event signing |
| announcement-media | Admin announcement upload, signing and removal |
| distribution-assets | Release upload, admin distribution review |
| stream-recordings | Recording storage and deletion |

Media references include profile photos/banners, play-track audio/covers, video paths, product images, NFC page tabs, event flyers, announcement paths, distribution paths, stream thumbnails and recording paths. Source code identifies these integrations; a live database/storage inventory is still required to measure exact counts and migration bytes. The backend was inaccessible during the signed-in verification attempt, so no migration-size estimate is claimed.

## Next reviewed phase

1. Confirm that only already-published artwork is eligible for this public bucket; keep original drafts/private files protected.
2. Inventory eligible objects and produce a manifest with reference, size, content type and content checksum. Do not rely on multipart ETags as MD5 checksums.
3. Copy only approved public assets using immutable keys while retaining originals. R2 storage/operations can incur Cloudflare charges; the connection itself does not move files.
4. Verify copied bytes, intended public access and actual artwork display, including resized image behavior on phones.
5. Review the exact URL/reference changes and rollback manifest before approval. Never bulk-rewrite existing URLs or enable new uploads as part of simply connecting the account.
6. Keep legacy storage until the owner approves a fully verified cutover. R2 does not replace the backend used for sign-in and account data.
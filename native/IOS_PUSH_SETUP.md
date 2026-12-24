# Native iPhone notifications

1. In Apple Developer, enable Push Notifications for `com.tunevio.app`.
2. Create an APNs signing key (.p8), enabling production access for this app. Keep the Key ID and Team ID.
3. Save `APNS_PRIVATE_KEY`, `APNS_KEY_ID` and `APNS_TEAM_ID` in the project's secure secrets form. Do not commit the key or paste it in chat.
4. Regenerate the App Store distribution provisioning profile after enabling Push Notifications. Replace the existing `IOS_PROVISIONING_PROFILE_BASE64` GitHub secret, retaining Associated Domains.
5. Publish the website changes, then run the existing iOS TestFlight workflow with a new unused build number. No auth, payment or streaming credentials change.
6. In the installed app, open Settings > Notifications and enable notifications on this device. Permission is never requested on launch.
7. Send a test notification. Confirm the notification and exact unread count while the app is closed, then read all notifications and confirm the badge clears. Repeat with 1 and 10 unread notifications, reopen, disable the device and sign out.

TestFlight and App Store use production APNs. Apple accepting a message is not proof of delivery. The sender does not add silent background execution or touch live audio. The OS can delay notifications and force-quit behavior must be tested on a physical iPhone. Badge reconciliation occurs while the app is open and with subsequent pushes, not continuously while closed.

Device rows are owner-scoped. Delivery records are service-only. Inbox jobs retain their existing one-use capability. Apple signing credentials remain server-only; the APNs signing endpoint is fixed and device tokens are validated. A unique notification/device claim prevents duplicate sends; failed/ambiguous claims are retained rather than automatically resent. Shipping remains blocked until the distribution profile includes production Push Notifications.
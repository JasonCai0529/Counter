# 08 — Privacy, Data Safety, and iOS Platform

## V1 privacy position

> **The user's progress belongs to the user and stays on their iPhone unless they deliberately export it.**

V1 uses local SQLite, local reward files, local preferences, and local notifications.

No account, backend, cloud database, analytics, advertising SDK, tracking SDK, push server, or remote progress processing.

## Local data categories

Counter stores locally:

- Counter configuration;
- progress entries;
- optional notes;
- timestamps/local dates;
- reward configuration;
- reward audio/video copy;
- reminder preferences;
- onboarding/small app preferences.

It does not need name, email, phone, address, location, contacts, calendar, HealthKit data, advertising ID, payment information, or external browsing/search history.

## No account / backend / tracking

No login or remote identity. Core functionality works offline. No behavioral advertising or cross-company tracking. Do not request ATT.

Initial V1 should not ship third-party product analytics or crash-reporting SDKs. Use TestFlight/App Store diagnostics initially. Any later telemetry addition requires a privacy review.

Initial V1 also does **not** use runtime EAS Update. EAS Build/Submit remain developer-side tooling.

## App Store privacy

If the final binary truly transmits no user data to developer/third-party runtime services, the expected privacy posture is "Data Not Collected," but this must be verified against the final production archive and every included SDK before submission.

Local on-device progress can be sensitive even if it is not "collected" by the developer. Treat titles/notes/reward metadata as private.

## Privacy policy

Ship a public privacy-policy URL and an in-app Settings → Privacy link.

The policy should explain:

- local-only progress storage;
- no Counter account/backend;
- no ads/tracking;
- local notifications;
- local reward media;
- user-controlled backup export;
- deletion/uninstall behavior;
- developer cannot recover deleted local-only data;
- any actual third-party/platform behavior.

Suggested in-app summary:

> Your progress stays on this iPhone. Counter doesn't require an account and doesn't upload your Counters, entries, notes, or reward clips to our servers. You can create a backup whenever you want.

## Retention / deletion

Data remains until explicit entry deletion, Counter deletion, restore replacement, Delete All Data, uninstall/device loss, etc.

Archive and Complete are not deletion.

Provide Settings → Data & Backup → **Delete All Counter Data** with strong confirmation.

## Backup requirement

V1 must include explicit backup/restore because long-term local history is valuable.

Backup is user-initiated file backup, not cloud sync.

Recommended bundle extension:

```text
.counterbackup
```

Internal structure:

```text
manifest.json
counter.db
rewards/<counter-id>/<reward-file>
```

Manifest includes backup format version, creation time, DB schema version, app version, and whether rewards are included.

Use SQLite's backup API to make a consistent snapshot; do not naïvely copy an open WAL database.

Include reward media in V1 backups. Do not load all media into JS memory simultaneously; use appropriate archive/native tooling.

Export via iOS share/file UI to a destination the user chooses. Counter itself does not upload the backup.

Warn that backup files may contain private data and should be stored somewhere trusted.

## Backup encryption

Do not invent custom V1 application-level encryption without a sound key/recovery design. Rely on iOS sandbox for live data and the security of the destination the user chooses. Dedicated encrypted backup can be a future feature.

Do not add SQLCipher merely for appearance of security without a defined threat/key-management model.

## Restore

Settings → Data & Backup → Restore Backup.

V1 restore **replaces** current Counter data; it does not merge, because merge semantics become a sync/conflict-resolution system.

Before replacement:

1. validate archive structure;
2. validate manifest/version;
3. ensure database exists;
4. open in temporary location;
5. migrate temporary DB if supported;
6. run integrity/foreign-key/domain checks;
7. validate reward paths;
8. enforce extraction size/count/path safety;
9. create an internal safety backup of current state;
10. perform the final swap as atomically as practical.

Treat backup as untrusted input. Defend against path traversal, absolute paths, decompression bombs, malformed DB, unreasonable file counts/expanded size.

After restore, clear stale scheduled notifications and reconcile from restored reminder configuration. Do not restore platform notification request IDs.

## Permissions

Ask only when needed and explain why before the system prompt.

V1 may need:

- notifications;
- conditional photo/media permission only if the selected Expo/iOS video path technically requires it.

V1 does not need camera, microphone, location, contacts, calendar, HealthKit, motion/fitness, Bluetooth, or tracking.

### Notifications

Ask only when enabling the first reminder. Request alert/sound only; do not request badge permission unless a real badge feature exists.

If denied, Counter remains functional and explains that permission can be changed in iOS Settings.

### Reward video

Open media selection only when user chooses Add Video Reward. Prefer system picker behavior that does not require broad photo-library enumeration. If a purpose string is required:

> Counter uses your photo library only when you choose a video to use as a reward for a Counter.

No camera permission; no microphone permission.

### Audio/backup files

Use system document picker for selected files. Counter receives only the user-selected item and copies it into private storage.

## Media privacy

After selecting reward media, copy it into app-owned private storage and stop depending on the original provider location. Deleting Counter's reward deletes only Counter's copy, not the original.

Do not retain unnecessary EXIF/GPS/device metadata. Need only type, name, size, duration, local path.

Generate internal filenames; never use original filenames or Counter titles directly as untrusted filesystem paths.

## Sandbox / networking

Live DB and rewards remain private to the app. No background upload. No clipboard monitoring or device fingerprinting.

## Privacy manifest / dependencies

Final iOS binary must have correct privacy-manifest/required-reason declarations. Do not invent reason codes. Audit each native dependency for network behavior, analytics, tracking, permissions, and privacy manifest.

Before App Store submission:

- build/archive production binary;
- generate aggregate privacy report;
- inspect all app/SDK declarations;
- inspect runtime network traffic;
- ensure App Store Connect answers and privacy policy match actual behavior.

## Logging

Production logs should avoid raw Counter titles, notes, reward filenames, and full backup paths. Prefer IDs, operation types, and error codes.

## Platform scope

V1 is iPhone-only, portrait, light appearance, App Store target. Expo SDK 57 baseline implies iOS 16.4+; do not fight the supported framework target without demonstrated market need.

Set `supportsTablet=false`. Avoid unnecessary background modes/capabilities. No CloudKit sync, HealthKit, or critical-alert entitlement.

## Safe-area/responsive layout

Support notches/Dynamic Island/home indicator and smaller supported iPhones. Avoid module-load hard-coded screen dimensions.

## Privacy regression

After adding/upgrading native dependencies: regenerate privacy report, inspect network traffic/permissions, and update declarations if behavior changed.

## V1 privacy promise

Counter should be able to truthfully say:

> Your progress lives on your iPhone. You don't need an account. We don't use your progress for advertising. We don't track you across apps. Your reward clips stay local. If you want a copy of your data, you can create one yourself.

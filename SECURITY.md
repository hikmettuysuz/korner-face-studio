# Privacy and security

Use your own recording only. The local page requests no camera or microphone permission. Use a current browser with its sandbox enabled. Do not upload a recording to a website. Run a trusted, inspected local copy with extensions disabled. The original video and any synced phone backups remain under your control.

The app reads the selected file as a browser blob. Runtime dependencies are embedded. The page restricts connections to blob URLs and rejects non-blob fetch calls before loading the SDK, including SDK metrics. There is no app account, server, local storage, analytics endpoint or video upload. Browser, OS, extensions, backups and cloud-synced folders are outside this boundary.

Selected samples are held in memory while previewing. Reset or close the tab to release them. This is not a secure erase. Only explicit export saves a face file. An exported texture contains recognizable facial pixels, may contain nearby background detail and is neither anonymous nor encrypted. Delete local copies you no longer want.

Checks on size, angles and detected faces are quality controls. No identity, age, consent, liveness or deepfake verification is provided. A checksum detects accidental damage. A modified client can create its own valid checksum. Never trust a client-side check as a multiplayer moderation or authentication decision. No online sharing is implemented.

Report a security problem privately through GitHub private vulnerability reporting when available. Do not post personal data, exploit samples or credentials in an issue.

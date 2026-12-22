# AdPilot Pro Studio

Windows desktop app built from the latest AdPilot Pro Studio source (`appId`: `com.adpilotpro.studioworkspace.desktop`, isolated data folder `%APPDATA%\AdPilotProStudio`). It includes campaign planning, Ads Manager report analysis, audience and settings guidance, billing help, Reach Planner, Lead Intelligence, Voice Guide, and multi-key Gemini failover (up to 20 keys).

## Run from source

1. Install Node.js 22 or newer and run `npm install`.
2. Fill the private `.env` file with your Gemini key(s) for a source run (`GEMINI_API_KEY` plus numbered keys `GEMINI_API_KEY_1` through `_20`).
3. Run `npm run dev`.

## Windows desktop build (Installer + Portable)

Run `npm run build:desktop`. It writes directly to `release/`:
- `AdPilot Pro Studio 1.0.7.exe` (Portable — no install needed)
- `AdPilot Pro Studio Setup 1.0.7.exe` (NSIS Setup Installer with Desktop & Start Menu shortcuts)
- `win-unpacked/`, `latest.yml`, `builder-debug.yml`, `.blockmap`

Because this build uses a unique `appId` (`com.adpilotpro.studioworkspace.desktop`) and isolated profile folder (`%APPDATA%\AdPilotProStudio`), it installs and runs side-by-side without overwriting or colliding with any older Meta AdPilot software.

On first launch, enter one or more Gemini keys (one per line). Keys are encrypted in your Windows user profile. Press `Ctrl+Shift+I` (or `View → Toggle Developer Tools`) to open DevTools, or use `File → Update API Keys (Reset & Restart)` to change keys anytime.

Keep `.env` local and private. The desktop installer does not bundle it.

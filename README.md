# Meta AdPilot

Windows desktop app built from the latest Meta AdPilot source. It includes campaign planning, Ads Manager report analysis, audience and settings guidance, billing help, and the Reach Planner. The language selector covers 13 locales, and Gemini can translate UI copy at runtime and cache those translations locally.

## Run from source

1. Install Node.js 22 or newer and run `npm install`.
2. Fill the private `.env` file with your Gemini key(s) for a source run. The app accepts `GEMINI_API_KEY` plus numbered keys `GEMINI_API_KEY_1` through `_20`.
3. Run `npm run dev`.

## Windows desktop build

Run `npm run build:desktop`. It writes an installer and portable executable to `release/`.
On first launch, enter one or more Gemini keys, one per line. AdPilot encrypts these in your Windows user profile. There is no Meta account login. The optional Meta Page token is for connected Page conversation features.

The app provides guidance for Meta workflows; it does not automatically edit account, billing, audience, or campaign settings, nor publish ads.

Keep `.env` local and private. The desktop installer does not bundle it.

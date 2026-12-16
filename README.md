# ReelAI Studio

Single-owner cloud video studio. The browser edits the script and plays the result. A Node worker runs Python speech synthesis, a local HyperFrames browser render and an FFmpeg audio mix. The original SadTalker prototype remains in app.py with [its original instructions](LEGACY.md). It is independent of this app.

## Start from Android

1. Sign in to GitHub in Chrome. Select the branch containing this README. Tap **Code → Codespaces → Create codespace**. Use Chrome's Desktop site option if the menu is hidden. Choose a machine with at least 2 CPUs and 8 GB RAM. Allow time for the first Docker build.
2. In the web editor's **Ports** panel open **3000**. Keep visibility **Private**. Codespaces runs npm ci during creation and starts the server automatically. If the server has stopped, open Terminal in the browser and run npm start. Startup logs are in /tmp/reelai.log.
3. Tap **Load Hindi sample**, then **Generate video**. Or enter a topic, choose language, voice, style and duration, and paste your own narration. With Gemini configured, tap **Write with Gemini** to edit a draft, or leave narration blank for automatic generation.
4. Choose 9:16 for Shorts, 16:9 for widescreen or 1:1 for square. Resolution is the shorter side in pixels. Music at zero mutes the melody. Scene sounds remain. Subtitles are burned into the video. Leave the server running. Reopen History to check a render, review its log, retry a failed job or download an MP4 to Android.
5. For automatic generation choose daily or weekly and save. The first run is one interval later. A filled script repeats, a blank script asks Gemini each time. Choose Off and save to stop. Generation never enables upload.
6. Download important videos before deleting a Codespace. A stopped Codespace cannot run timers. Overdue tasks run once on restart. Use an always-on server for reliable scheduling.

## Configuration

Add optional values under GitHub **Settings → Codespaces → Secrets** and grant this repository access. Restart the Codespace after changes. For a separate server use a private .env file based on .env.example. Never commit it. Only use HTTPS and a single trusted account. The editor, history and OAuth grant are shared across all visitors to the instance.

| Variable | Purpose |
| --- | --- |
| APP_PASSWORD | Strong random password for HTTP Basic login with username studio. Required outside private development and to connect YouTube. Also protects the encrypted OAuth refresh token. Reconnect after rotating. |
| PRIVATE_PREVIEW | Set to 1 only behind authenticated private port access. Codespaces sets this automatically. Without APP_PASSWORD this bypasses app login. |
| GEMINI_API_KEY | Server-side key from Google AI Studio. Optional for custom scripts. |
| GEMINI_MODEL | Defaults to gemini-2.5-flash. Set to a supported JSON generation model in your account. |
| YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET | Google OAuth web application credentials. |
| PUBLIC_URL | Exact HTTPS origin with no trailing slash for OAuth, e.g. https://studio.example.org |
| TTS | edge (default) or gtts. Edge selects Swara/Madhur or Jenny/Guy. A failed Edge request switches to Google Translate's default voice for remaining lines. Gender selection is unavailable on this fallback. |
| PORT | 3000 by default. |
| HYPERFRAMES_BROWSER_PATH | Chromium executable, automatically detected on Linux. |

### YouTube

Enable YouTube Data API v3 in Google Cloud, configure the consent screen, add your account as a test user where required, and create a Web client. Register the exact redirect URI formed by appending /oauth/callback to PUBLIC_URL. Use an HTTPS host accepted by Google. Some shared preview domains may be rejected. Use a stable domain in that case. Save the settings above, restart and tap Connect YouTube. The grant requests youtube.upload only. Revoke via Google Account permissions when finished.

Select a finished video from history. The title and tags appear in Automation. Gemini drafts supply metadata. For custom scripts the title is the topic, the description uses narration and the tags use style and topic. Check the one-upload permission box and tap Upload privately, or set a future time on your phone then tap Schedule private upload. Cancel a pending upload there. This schedules file transfer to YouTube as **private**. Publication is a separate decision in YouTube Studio. An interrupted upload may already exist, so check YouTube before repeating it.

## Docker on a cloud host

Use a Linux host with persistent storage. Set APP_PASSWORD in .env before starting. Place an HTTPS reverse proxy in front of the loopback port. Preserve Authorization and forward the OAuth callback.

```sh
cp .env.example .env
chmod 600 .env
# Fill in APP_PASSWORD and any optional credentials.
docker build -t reelai .
docker run -d --name reelai --restart unless-stopped --init --shm-size=1g \
  -p 127.0.0.1:3000:3000 --env-file .env -v reelai-data:/studio/data reelai
docker logs reelai
```

## Manual installation on Debian Linux

Install Node.js 22.19 or newer (tested with 24). Docker supplies Node 24. From this checkout run these commands with an account allowed to install packages.

```sh
sudo apt-get update
sudo apt-get install -y chromium ffmpeg python3-venv fonts-liberation git ca-certificates
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements-studio.txt
npm ci
npx skills add heygen-com/hyperframes -a codex -y
npm test
npm run sample
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames data/sample/video.mp4
cp .env.example .env
chmod 600 .env
# Set APP_PASSWORD in .env before starting.
npm start
```

The [HyperFrames CLI](https://github.com/heygen-com/hyperframes) is installed from its npm distribution by the lockfile. Agent skills are optional for runtime. The sample command replaces the local sample directory's generated media. Run before starting the server to import it into History.

## Rendering details and limits

- Script timing comes from individual speech clip durations measured by FFprobe. FFmpeg adjusts speed and pads each slot. Aim for about 1.9 words per second. Very short scripts leave pauses. Overly dense scripts fail with a log. Maximum 250 caption segments and 12,000 characters, 15–600 seconds at 24 fps. A ten-minute export has 14,400 frames. Start with a short test.
- Gemini selects scene labels, actions and environments. The original procedural animation in animation.js has a fixed repertoire of walking, standing, coaching and swimming, with park, city, night and pool settings. Styles change prompts, palette, overlays or score. It cannot illustrate arbitrary objects or generate new character designs. The Hindi pool lesson is specifically choreographed. Check generated facts and safety guidance before sharing.
- GSAP drives the seekable canvas and SVG composition. FFmpeg mixes speech with original synthesized music and effects. You may use the supplied melody and effects royalty-free. No logo overlay is added. Check third-party software, speech and model terms for your intended use.
- Scripts go to external speech services. Gemini receives the topic when generating scripts. Edge and Google Translate TTS use unofficial online endpoints with no guaranteed availability. Both may throttle or block cloud IPs. Do not submit sensitive text. Review [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) and [YouTube quotas](https://developers.google.com/youtube/v3/determine_quota_cost). Uploads consume quota. Unverified API projects may be restricted to private uploads. Google testing grants may expire after seven days.
- [Codespaces](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces) bills compute and storage beyond included allowances. Cloud VMs, bandwidth, storage, and model calls can cost money. A 30-second local cloud test used about 77 seconds of rendering plus speech and mixing. Long jobs may exceed idle timeouts. Watch disk usage, especially for long renders. One worker runs at a time. Keep one server process per data directory. Back up data/ securely. It holds scripts, job records, OAuth state, intermediates and MP4s. No automatic deletion.
- npm test runs isolated auth, validation, scheduling and service guard tests. npm run sample exercises actual external speech and rendering. Live Gemini and YouTube calls require your own credentials.

### Docker storage and network notes

Use a host with at least 15 GB free as a starting point and monitor render storage. The test image built at about 1.66 GB. A 7.9 GB cloud filesystem with Docker's VFS driver ran out of space creating the writable container layer. Container startup remains unverified on that host. The native cloud installation rendered successfully. Prefer overlay2 where supported. If your network uses a private CA, pass a trusted combined PEM bundle to BuildKit with docker build --secret id=proxy_ca,src=/path/to/bundle.pem -t reelai . and mount it read-only at runtime for clients requiring it. Never disable TLS verification.

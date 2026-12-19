# Video Maker - Phase 1

Phase 1 is the working dashboard and AI content-planning monorepo. It includes an Express/TypeScript API, React/TypeScript/Vite UI, Groq-backed script generation, mock video and voiceover providers, request validation, centralized errors, and local JSON persistence with optional MongoDB storage.

The content planner sends a validated brief to the backend. The backend uses Groq when configured, otherwise a clearly identified mock script; every successful result is saved and appears on the dashboard. Mock video and voiceover endpoints provide explicit completion responses without calling external paid services. Human review and publishing are not automated.

# Video Maker - Phase 2

Phase 2 extends the application with media uploads, projects/scenes, and an FFmpeg render engine. FFmpeg and ImageMagick are used locally for 1080x1920 or 1920x1080 MP4 exports. Text overlays are rendered to an image by ImageMagick and composited by FFmpeg.

macOS:

```bash
brew install ffmpeg imagemagick
```

Phase 2 workflow:

1. Generate or select a Phase 1 content project.
2. Open **Create Video**.
3. Create a project from content.
4. Upload MP4/MOV/JPG/PNG/audio assets.
5. Assign assets and edit scene text/duration.
6. Choose Reels, Shorts, or landscape preset.
7. Render and preview the MP4.

ElevenLabs and Runway variables are prepared in `.env.example` but paid calls are not made automatically. Real credentials and explicit provider actions are required for later integrations.

Phase 2 also includes scene add/edit/delete/reorder, asset preview/delete, mock or ElevenLabs voiceover generation, subtitle SRT/ASS generation, project approval/rejection/export states, and FFmpeg voice/music mixing.

ElevenLabs is called only from the explicit voiceover Generate action. Set `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` in `.env` to enable real calls; `ELEVENLABS_MODEL_ID` optionally selects the model (default `eleven_multilingual_v2`). Missing credentials use a local mock WAV asset.

### Phase 2 verification

1. Start the app with `npm run dev`.
2. Generate a content plan and open **Create Video**.
3. Create a project from the generated content.
4. Upload media and assign it to scenes.
5. Edit scenes, reorder/delete/add scenes, and select background music.
6. Generate mock voiceover (or configure ElevenLabs).
7. Enable subtitles and render.
8. Preview and download the MP4, then manually Approve or Reject.

Remaining limitations:
- The installed FFmpeg build does not provide `drawtext` or `subtitles` filters, so visible subtitles are composited as ImageMagick PNG overlays while SRT/ASS sidecars are also generated.
- ElevenLabs real calls require valid account/voice credentials and explicit user actions.
- Runway integration remains planned and is not a Phase 2 paid call.
- Scene audio from uploaded MP4 is preserved where FFprobe detects an audio stream.
- FFmpeg audio mixing has basic volume/fade support; complex per-clip timelines are not yet a full professional editor.

## Architecture

- `apps/frontend`: React, Tailwind CSS, and Vite dashboard.
- `apps/backend`: Express REST API and business/provider modules.
- `apps/backend/src/modules/providers`: provider abstractions and integrations.
- `apps/backend/src/services/storage.ts`: MongoDB repository with local JSON fallback.
- `packages/shared`: reserved for shared Phase 1+ contracts.

The UI calls the backend only; Groq and future provider credentials remain server-side.

## macOS installation

Node.js 22+ and npm are recommended.

```bash
brew install node mongodb-community ffmpeg
brew services start mongodb-community
```

If MongoDB is not wanted, skip it and the application will use `apps/backend/data/content.json`. MongoDB and FFmpeg are optional for the Phase 1 flow; FFmpeg is required for later media-processing phases.

## Install

```bash
cd /Users/divyanshu/Documents/ai-projects/video-maker
npm install
cp .env.example .env
```

For Groq:

1. Create a Groq API key in the Groq Console.
2. Put it in `.env` as `GROQ_API_KEY=gsk_...`.
3. Restart the backend.

Without a Groq key, script generation uses a clearly identified mock provider and the app remains fully usable. No paid API call is made on startup or tests.

## Run locally

```bash
npm run dev
```

- Frontend: http://localhost:5175
- Backend: http://localhost:4100
- Health: http://localhost:4100/api/health

## Build and test

```bash
npm run build
npm test
```

## Environment

See [.env.example](.env.example). Provider and Mongo variables are optional in Phase 1. Do not commit `.env`, API keys, generated media, or secrets.

## API

- `GET /api/health`
- `GET /api/dashboard`
- `POST /api/content/generate`
- `POST /api/providers/video/generate`
- `POST /api/providers/voice/generate`

## Phase 1 behavior

The content planner sends a validated brief to the backend. The backend uses Groq when configured, otherwise a mock script; every successful result is saved and appears on the dashboard. Mock video and voiceover endpoints provide explicit completion responses without calling external paid services. Human review and publishing are not automated.

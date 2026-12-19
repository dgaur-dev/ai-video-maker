# AI Video Maker

Create, edit, voice, subtitle, and export short-form video projects in a local AI-assisted content workflow.

![Phase](https://img.shields.io/badge/status-Phase%202-blue)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-lightgrey)
![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61DAFB)
![Backend](https://img.shields.io/badge/backend-Express%20%2B%20TypeScript-3178C6)

## Overview

**AI Video Maker** is a monorepo for turning content briefs into structured scenes and exportable vertical or landscape videos. It combines a React dashboard, an Express/TypeScript API, local media handling, FFmpeg rendering, optional Groq planning, and optional ElevenLabs voiceover generation.

> Provider integrations are explicit and optional. Missing credentials should use mock/local behavior rather than make paid calls automatically.

## Demo

<video src="./demos/ai-video-maker-demo.mp4" controls width="720">
  Your browser does not support the video tag.
</video>

[Download or view the demo](demos/ai-video-maker-demo.mp4)

## Highlights

- AI-assisted content briefs and scripts
- Scene-based project editing
- MP4/MOV image and audio uploads
- 9:16 Reels/Shorts and 16:9 exports
- Local FFmpeg rendering
- Text overlays and SRT/ASS subtitles
- Optional Groq script generation
- Optional ElevenLabs voiceover generation
- Project approval/export workflow

## Tech stack

| Area | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Express, TypeScript |
| Media | FFmpeg, ImageMagick |
| AI/providers | Groq, ElevenLabs |
| Persistence | Local JSON, optional MongoDB |

## Project structure

```text
apps/
  backend/    Express API, providers, project storage, renderer
  frontend/   React dashboard and video editor
packages/
  shared/     Reserved for shared contracts
```

## Phase 1: Content planning

Phase 1 provides the dashboard and AI content-planning workflow:

- Create a validated content brief.
- Generate a title, script, scenes, on-screen copy, caption, hashtags, and CTA.
- Use Groq when configured or a clearly identified mock provider.
- Review and save generated content locally.

Mock video and voiceover endpoints complete explicitly and do not call paid services.

## Phase 2: Media and rendering

Phase 2 adds a scene/project workflow and local export engine:

1. Generate or select content.
2. Create a video project.
3. Upload MP4, MOV, JPG, PNG, MP3, or WAV assets.
4. Assign media and edit scene copy/duration.
5. Select a preset and optional background music.
6. Generate voiceover/subtitles.
7. Render, preview, approve, and download.

### macOS prerequisites

```bash
brew install node ffmpeg imagemagick
```

Node.js 22+ and npm are recommended.

## Install

```bash
git clone https://github.com/dgaur-dev/ai-video-maker.git
cd ai-video-maker
npm install
cp .env.example .env
npm run dev
```

- Frontend: http://localhost:5175
- Backend: http://localhost:4100
- Health: http://localhost:4100/api/health

## Environment

Configure [.env.example](.env.example) as needed. Provider credentials are optional and should remain server-side.

```env
GROQ_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
ELEVENLABS_MODEL_ID=eleven_multilingual_v2
```

Never commit `.env`, API keys, generated media, uploads, or secrets.

## Build and test

```bash
npm run build
npm test
```

## Main API routes

- `GET /api/health`
- `GET /api/dashboard`
- `GET /api/content`
- `POST /api/content/generate`
- `GET /api/projects`
- `POST /api/projects/from-content/:contentId`
- `POST /api/render/:id`
- `POST /api/providers/voice/generate`

## Current limitations

- Rendering is a simple scene compositor, not a full professional NLE.
- The bundled FFmpeg setup may not provide every `drawtext`/`subtitles` filter, so visible subtitles are composited as ImageMagick overlays.
- ElevenLabs and Runway credentials must be valid and calls should remain explicit.
- Scene audio is preserved when FFprobe detects an audio stream.
- Real footage and human/instructor recordings are recommended for final academy marketing.
- Paid provider usage can incur account charges.

## Contributing

Issues and pull requests are welcome. Please do not submit secrets or generated media.

## License

Add a license appropriate for this project before public distribution.

# Bhakti Marg Gyan

[![Live site](https://img.shields.io/badge/Live-bhakti--marg--gyan.vercel.app-orange)](https://bhakti-marg-gyan.vercel.app/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](./server/package.json)

Bhakti Marg Gyan is a spiritual guidance application that answers questions from indexed teachings and video transcripts. It combines a React chat interface with source-grounded retrieval, transcript timestamps, uploaded-media support, and a content-management dashboard.

**Live application:** https://bhakti-marg-gyan.vercel.app/

## Features

- AI chat in English and multiple Indian languages
- Short answers with expandable detailed explanations
- Source citations linked to the exact YouTube timestamp
- Inline YouTube section player and uploaded-video playback
- Conversation-aware follow-up questions
- MongoDB and Neon/Neon PostgreSQL retrieval support
- Hybrid transcript search with text, phrase, and vector retrieval
- AI provider fallback across Gemini, Groq, and OpenAI
- Video ingestion from YouTube or uploaded media
- Transcript chunking, indexing, reindexing, and source review
- Video ingestion dashboard with seed and processing status
- Light and dark themes

## Application Pages

| Route | Purpose |
|---|---|
| `/` | Main AI chat experience |
| `/teachings` | Core Bhakti Marg teachings |
| `/about` | Information about Maharaj Ji and the platform |
| `/dashboard` | Content ingestion and transcript management |

## Technology Stack

### Frontend

- React 18
- TypeScript
- Vite
- React Router
- TanStack Query
- Tailwind CSS
- Radix UI and shadcn/ui
- Lucide React
- Framer Motion

### Backend

- Node.js
- Express
- MongoDB/Mongoose
- Neon PostgreSQL
- AssemblyAI, Deepgram, or other configured transcript providers
- OpenAI embeddings
- Gemini, Groq, and OpenAI response providers

### Deployment

- Frontend: Vercel
- API gateway/reverse proxy support: Vercel or Azure Functions
- Backend: Express-compatible Node.js hosting

## How It Works

1. A question is normalized and translated for transcript retrieval.
2. The system retrieves relevant transcript chunks using MongoDB, Neon, or both, depending on configuration.
3. The retrieved passages are ranked and presented with their source metadata.
4. Gemini, Groq, or OpenAI generates a grounded response using the retrieved context.
5. Citations are resolved to source URLs and timestamp ranges.

The more detailed retrieval and ingestion design is documented in [SEARCH_AND_RETRIEVAL_README.md](./SEARCH_AND_RETRIEVAL_README.md).

## Project Structure

```text
src/
  components/       Chat UI, navigation, and shared components
  lib/              API configuration
  pages/            Ask, teachings, about, and dashboard routes
server/
  config/           Seed data and server configuration
  controllers/      Ingestion and AI chat endpoints
  db/               MongoDB and Neon database setup
  models/           Mongoose schemas
  scripts/          Migrations and maintenance tools
  services/         Retrieval, transcription, seeding, and AI services
  tests/            Backend validation and provider tests
api/
  src/              Azure Functions API gateway
public/             Static application assets
```

## Local Development

### Prerequisites

- Node.js 18 or newer
- npm
- MongoDB or MongoDB Atlas
- A PostgreSQL database if using Neon retrieval
- API keys for the providers you want to enable

### 1. Install and run the frontend

```bash
npm install
npm run dev
```

The Vite application normally runs at `http://localhost:8080`. It uses `http://localhost:5001` for API requests during local development unless `VITE_API_BASE_URL` is set.

### 2. Configure and run the backend

Create `server/.env` for the backend. Do not commit this file.

```dotenv
# Application
PORT=5001
NODE_ENV=development
AUTO_SEED=false

# Databases
MONGO_URI=your_mongodb_connection_string
DATABASE_URL=your_neon_postgres_connection_string

# Retrieval provider: mongodb, neon, or hybrid
TRANSCRIPT_SEARCH_PROVIDER=hybrid

# AI providers
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key
OPENAI_API_KEY=your_openai_api_key

# Transcript providers
TRANSCRIPT_PROVIDER=assemblyai
ASSEMBLYAI_API_KEY=your_assemblyai_api_key
DEEPGRAM_API_KEY=your_deepgram_api_key
```

Additional provider variables used by specific integrations are documented in the backend source. Only configure keys required for the selected services.

Start the backend:

```bash
cd server
npm install
npm run dev
```

The health endpoint is available at `http://localhost:5001/healthz`.

### 3. Frontend API override

To point the frontend at a deployed or custom backend:

```dotenv
VITE_API_BASE_URL=https://your-api-host.example.com
```

In production, the Vercel configuration proxies `/api/*` requests to the configured Bhakti Marg API backend.

## Main API Routes

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/healthz` | Backend health check |
| `POST` | `/api/ask` | Ask a grounded question |
| `POST` | `/api/tts` | Generate text-to-speech audio |
| `GET` | `/api/ingest/videos` | List indexed videos |
| `GET` | `/api/ingest/videos/:videoId` | Get a video's transcript |
| `POST` | `/api/ingest/process` | Ingest a YouTube or hosted video |
| `POST` | `/api/ingest/upload` | Upload and ingest video media |
| `POST` | `/api/ingest/reindex` | Reindex the transcript corpus |
| `DELETE` | `/api/ingest/videos/:videoId` | Remove an indexed video |
| `GET` | `/api/seed/status` | Check seed-list ingestion status |
| `GET` | `/api/seed` | Trigger seeded video ingestion |

## Scripts

### Frontend

```bash
npm run dev        # Start Vite development server
npm run build      # Build production frontend
npm run build:dev  # Build in development mode
npm run preview    # Preview the production build locally
```

### Backend

```bash
npm run dev                        # Start with nodemon
npm start                          # Start the Express server
npm test                           # Run search-provider tests
npm run migration:neon:dry-run    # Preview MongoDB-to-Neon migration
npm run migration:neon            # Run MongoDB-to-Neon migration
npm run migration:neon:verify     # Verify migrated records
```

Run backend scripts from the `server` directory.

## Deployment

The frontend is deployed at:

https://bhakti-marg-gyan.vercel.app/

The repository includes Vercel rewrite rules that route `/api/*` and `/api/healthz` to the separate API deployment. For a separate frontend/API setup:

1. Deploy the frontend to Vercel.
2. Deploy or configure the Express backend.
3. Set `VITE_API_BASE_URL` if the frontend should call the backend directly.
4. Update `vercel.json` rewrites if the API deployment URL changes.
5. Configure database and AI-provider secrets in the backend hosting environment.

The API deployment must also expose `/healthz`, `/api/ask`, ingestion routes, and configured seed routes.

## Security

- Never commit `.env`, `.env.json`, credentials, API keys, or database URLs.
- Keep administrative ingestion and dashboard endpoints restricted in deployed environments.
- Rotate a key immediately if it is ever committed or exposed.
- Review server access controls before enabling public write endpoints.

## Repository

- **GitHub:** https://github.com/yogesh832/bhakti-marg-gyan
- **Issues:** https://github.com/yogesh832/bhakti-marg-gyan/issues
- **Live site:** https://bhakti-marg-gyan.vercel.app/

## Disclaimer

Bhakti Marg Gyan is an AI-assisted learning and transcription project. Responses are generated from indexed material and may contain mistakes or incomplete context. The application is not a substitute for personal guidance from a qualified spiritual teacher. For important decisions, consult appropriate professional or spiritual guidance.

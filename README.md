# ChessGoated

ChessGoated is a beginner-friendly chess website built with React, Vite, chess.js, and Supabase.

## Current starter features

- Beginner tutorial with four short lessons.
- Chessboard with legal moves.
- Four local practice bots: Pawnie, Knightley, Bishop, and Grandmaster.
- A move suggestion helper available only in bot practice.
- Supabase email sign-in and sign-up wiring.

The bots are simple local practice opponents. They are not Stockfish or online opponents. Tutorial completion is currently saved in the browser; Supabase progress syncing will be connected after the database is set up.

## Run locally

1. Install Node.js.
2. Open this repository in a terminal.
3. Run `npm install`.
4. Copy `.env.example` to `.env.local`.
5. Add your ChessGoated Supabase URL and publishable key to `.env.local`.
6. Run `npm run dev`.

## Supabase environment variables

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Use only the publishable key in this browser app. Never put a Supabase secret/service-role key in frontend code.

## Render

Create a Static Site connected to this repository:

- Build command: `npm install && npm run build`
- Publish directory: `dist`

Add the two Vite environment variables in Render's environment settings before deploying.

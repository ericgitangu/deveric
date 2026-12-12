-- Semantic + full-text search over published projects, posts and fixed pages.
-- Postgres (Neon) with pgvector. Idempotent: safe to re-run.
--
--   psql "$SEARCH_INGEST_DATABASE_URL" -f db/search-schema.sql
--
-- One row per chunk of a document. Chunks are keyed by a content hash
-- (sha256 of model | dimensions | embedded text), so re-ingesting unchanged
-- content embeds nothing, and changing the model or dimensions re-embeds all.
--
-- No ANN index: at this size (hundreds to a few thousand chunks) an exact
-- scan is a few milliseconds with perfect recall. Add HNSW past ~50k rows:
--   CREATE INDEX ... USING hnsw (embedding vector_cosine_ops);

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS search_chunks (
	id         bigserial PRIMARY KEY,
	hash       text NOT NULL UNIQUE,
	type       text NOT NULL CONSTRAINT search_chunks_type_check CHECK (type IN ('project', 'post', 'page')),
	slug       text NOT NULL,
	title      text NOT NULL,
	url        text NOT NULL,
	heading    text,
	body       text NOT NULL,
	embedding  vector(384) NOT NULL, -- bge-small-en-v1.5 (app/lib/search/embedder.mjs)
	tsv        tsvector GENERATED ALWAYS AS (
		setweight(to_tsvector('english', title), 'A') ||
		setweight(to_tsvector('english', coalesce(heading, '')), 'B') ||
		setweight(to_tsvector('english', body), 'C')
	) STORED,
	created_at timestamptz NOT NULL DEFAULT now()
);

-- Tables made before fixed pages were embedded allow only projects and posts.
-- Widen that check in place (the inline CHECK above was auto-named
-- search_chunks_type_check, so this replaces it whichever way it was made).
ALTER TABLE search_chunks DROP CONSTRAINT IF EXISTS search_chunks_type_check;
ALTER TABLE search_chunks ADD CONSTRAINT search_chunks_type_check CHECK (type IN ('project', 'post', 'page'));

CREATE INDEX IF NOT EXISTS search_chunks_tsv_gin ON search_chunks USING gin (tsv);
CREATE INDEX IF NOT EXISTS search_chunks_type_slug ON search_chunks (type, slug);

-- The site's query path connects as a read-only role; the owner role used by
-- scripts/search-ingest.mjs never goes into Vercel's runtime environment.
-- Create the role once IN SQL, as the owner:
--   CREATE ROLE search_reader WITH LOGIN PASSWORD '<random, 60+ bits>';
--   GRANT CONNECT ON DATABASE neondb TO search_reader;
-- Not with `neonctl roles create` or the Neon console: roles made there join
-- neon_superuser, which is not read-only. Then (re-)run this file to grant:
DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'search_reader') THEN
		GRANT USAGE ON SCHEMA public TO search_reader;
		GRANT SELECT ON search_chunks TO search_reader;
	END IF;
	-- Automatic ingest connects as search_writer (created like
	-- search_reader): it can change rows in this one table and nothing else.
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'search_writer') THEN
		GRANT USAGE ON SCHEMA public TO search_writer;
		GRANT SELECT, INSERT, DELETE ON search_chunks TO search_writer;
		GRANT USAGE ON SEQUENCE search_chunks_id_seq TO search_writer;
	END IF;
END $$;

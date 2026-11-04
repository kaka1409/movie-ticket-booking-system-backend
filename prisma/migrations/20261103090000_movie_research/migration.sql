CREATE TABLE "movie_research_candidate" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tmdb_id" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "original_title" TEXT,
  "synopsis" TEXT,
  "synopsis_vi" TEXT,
  "director" TEXT,
  "language" TEXT,
  "duration" INTEGER,
  "release_date" DATE,
  "poster_url" TEXT,
  "genres" JSONB NOT NULL DEFAULT '[]',
  "markets" JSONB NOT NULL DEFAULT '[]',
  "source_url" TEXT NOT NULL,
  "ai_reason" TEXT,
  "ai_confidence" INTEGER,
  "ai_model" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "imported_movie_id" UUID,
  "discovered_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "movie_research_candidate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "movie_research_candidate_imported_movie_id_fkey" FOREIGN KEY ("imported_movie_id") REFERENCES "movie"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "movie_research_candidate_tmdb_id_key" ON "movie_research_candidate"("tmdb_id");
CREATE UNIQUE INDEX "movie_research_candidate_imported_movie_id_key" ON "movie_research_candidate"("imported_movie_id");
CREATE INDEX "movie_research_candidate_status_release_date_idx" ON "movie_research_candidate"("status", "release_date");

CREATE TABLE "movie_research_run" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "status" TEXT NOT NULL DEFAULT 'running',
  "discovered" INTEGER NOT NULL DEFAULT 0,
  "enriched" INTEGER NOT NULL DEFAULT 0,
  "error" TEXT,
  "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finished_at" TIMESTAMPTZ,
  CONSTRAINT "movie_research_run_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "movie_research_run_started_at_idx" ON "movie_research_run"("started_at");

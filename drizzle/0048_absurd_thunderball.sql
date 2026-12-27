CREATE TYPE "public"."import_run_direction" AS ENUM('import', 'export');--> statement-breakpoint
ALTER TABLE "import_runs" ADD COLUMN "direction" "import_run_direction" DEFAULT 'import' NOT NULL;
CREATE TYPE "public"."dive_signature_source" AS ENUM('divemate', 'upload', 'drawn');--> statement-breakpoint
CREATE TABLE "dive_signatures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dive_id" uuid NOT NULL,
	"buddy_id" uuid,
	"source" "dive_signature_source" NOT NULL,
	"signed_at" timestamp,
	"path" text NOT NULL,
	"storage_path" text NOT NULL,
	"thumbnail_storage_path" text,
	"mime_type" text,
	"byte_size" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "dive_signatures" ("id", "dive_id", "source", "signed_at", "path", "storage_path", "thumbnail_storage_path", "mime_type", "byte_size", "created_at", "updated_at")
SELECT "id", "dive_id", 'divemate',
	CASE WHEN m[1] IS NOT NULL THEN make_timestamp(2000 + substr(m[1], 1, 2)::int, substr(m[1], 3, 2)::int, substr(m[1], 5, 2)::int, substr(m[1], 7, 2)::int, substr(m[1], 9, 2)::int, substr(m[1], 11, 2)::int) END,
	"path", "storage_path", "thumbnail_storage_path", "mime_type", "byte_size", "created_at", "updated_at"
FROM "pictures" LEFT JOIN LATERAL regexp_match("path", 'Signature_(\d{12})\.[^/.]+$') AS m ON true
WHERE "kind" = 'signature' AND "dive_id" IS NOT NULL AND "storage_path" IS NOT NULL;--> statement-breakpoint
UPDATE "external_record_links" SET "canonical_entity_type" = 'signature'
WHERE "canonical_entity_type" = 'picture' AND "canonical_entity_id" IN (SELECT "id" FROM "dive_signatures");--> statement-breakpoint
DELETE FROM "pictures" WHERE "id" IN (SELECT "id" FROM "dive_signatures");--> statement-breakpoint
-- A signature without a dive or a file has nowhere to go; keep it as a photo.
UPDATE "pictures" SET "kind" = 'photo' WHERE "kind" = 'signature';--> statement-breakpoint
ALTER TABLE "pictures" ALTER COLUMN "kind" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "pictures" ALTER COLUMN "kind" SET DEFAULT 'photo'::text;--> statement-breakpoint
DROP TYPE "public"."picture_kind";--> statement-breakpoint
CREATE TYPE "public"."picture_kind" AS ENUM('photo', 'profile');--> statement-breakpoint
ALTER TABLE "pictures" ALTER COLUMN "kind" SET DEFAULT 'photo'::"public"."picture_kind";--> statement-breakpoint
ALTER TABLE "pictures" ALTER COLUMN "kind" SET DATA TYPE "public"."picture_kind" USING "kind"::"public"."picture_kind";--> statement-breakpoint
ALTER TABLE "dive_signatures" ADD CONSTRAINT "dive_signatures_dive_id_dives_id_fk" FOREIGN KEY ("dive_id") REFERENCES "public"."dives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dive_signatures" ADD CONSTRAINT "dive_signatures_buddy_id_buddies_id_fk" FOREIGN KEY ("buddy_id") REFERENCES "public"."buddies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dive_signatures_dive_id_index" ON "dive_signatures" USING btree ("dive_id");
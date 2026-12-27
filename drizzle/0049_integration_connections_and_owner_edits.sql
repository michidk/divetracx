CREATE TABLE "integration_connections" (
	"integration_key" text PRIMARY KEY NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"secret" jsonb NOT NULL,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "owner_edits" (
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"field" text NOT NULL,
	"source_value" jsonb,
	"edited_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "owner_edits_entity_type_entity_id_field_pk" PRIMARY KEY("entity_type","entity_id","field")
);
--> statement-breakpoint
CREATE TABLE "sync_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"integration_key" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"field" text NOT NULL,
	"source_value" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "sync_decisions_value_index" ON "sync_decisions" USING btree ("entity_type","entity_id","field");--> statement-breakpoint
INSERT INTO "integration_connections" ("integration_key", "secret", "connected_at", "created_at", "updated_at")
SELECT 'garmin', jsonb_build_object('oauth1', "oauth1_token", 'oauth2', "oauth2_token"), coalesce("tokens_saved_at", now()), "created_at", "updated_at"
FROM "garmin_accounts"
WHERE "oauth1_token" IS NOT NULL AND "oauth2_token" IS NOT NULL
ON CONFLICT DO NOTHING;

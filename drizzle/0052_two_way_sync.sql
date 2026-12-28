CREATE TYPE "public"."sync_record_rule" AS ENUM('ignore', 'new');--> statement-breakpoint
CREATE TYPE "public"."sync_review_reason" AS ENUM('conflict', 'missing_local', 'missing_remote', 'uncertain_pair');--> statement-breakpoint
ALTER TYPE "public"."import_run_direction" ADD VALUE 'sync';--> statement-breakpoint
CREATE TABLE "sync_links" (
	"integration_key" text NOT NULL,
	"kind" text NOT NULL,
	"local_id" uuid NOT NULL,
	"remote_id" text NOT NULL,
	"local_hash" text NOT NULL,
	"remote_hash" text NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_links_integration_key_kind_local_id_pk" PRIMARY KEY("integration_key","kind","local_id")
);
--> statement-breakpoint
CREATE TABLE "sync_record_rules" (
	"integration_key" text NOT NULL,
	"kind" text NOT NULL,
	"side" text NOT NULL,
	"record_id" text NOT NULL,
	"rule" "sync_record_rule" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_record_rules_integration_key_kind_side_record_id_pk" PRIMARY KEY("integration_key","kind","side","record_id")
);
--> statement-breakpoint
CREATE TABLE "sync_review_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"integration_key" text NOT NULL,
	"kind" text NOT NULL,
	"reason" "sync_review_reason" NOT NULL,
	"local_id" uuid,
	"remote_id" text,
	"candidate_remote_ids" jsonb,
	"local_version" jsonb,
	"remote_version" jsonb,
	"local_hash" text,
	"remote_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sync_links" ADD CONSTRAINT "sync_links_integration_key_integrations_key_fk" FOREIGN KEY ("integration_key") REFERENCES "public"."integrations"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_record_rules" ADD CONSTRAINT "sync_record_rules_integration_key_integrations_key_fk" FOREIGN KEY ("integration_key") REFERENCES "public"."integrations"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_review_items" ADD CONSTRAINT "sync_review_items_integration_key_integrations_key_fk" FOREIGN KEY ("integration_key") REFERENCES "public"."integrations"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sync_links_remote_unique" ON "sync_links" USING btree ("integration_key","kind","remote_id");--> statement-breakpoint
CREATE INDEX "sync_review_items_integration_index" ON "sync_review_items" USING btree ("integration_key","kind");
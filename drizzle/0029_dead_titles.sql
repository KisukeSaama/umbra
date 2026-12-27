ALTER TABLE "media" ADD COLUMN "checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "missing_since" timestamp with time zone;
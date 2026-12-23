CREATE TABLE "monthly_recap" (
	"month" text PRIMARY KEY NOT NULL,
	"announcement_id" uuid,
	"figures" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monthly_recap_announcement_id_unique" UNIQUE("announcement_id"),
	CONSTRAINT "monthly_recap_month_check" CHECK ("monthly_recap"."month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);
--> statement-breakpoint
ALTER TABLE "monthly_recap" ADD CONSTRAINT "monthly_recap_announcement_id_announcement_id_fk" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcement"("id") ON DELETE set null ON UPDATE no action;
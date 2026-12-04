CREATE TYPE "public"."feed_ats" AS ENUM('greenhouse', 'lever', 'ashby', 'workable', 'smartrecruiters');--> statement-breakpoint
CREATE TABLE "feed_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ats" "feed_ats" NOT NULL,
	"board" text NOT NULL,
	"external_id" text NOT NULL,
	"company" text NOT NULL,
	"title" text NOT NULL,
	"location" text NOT NULL,
	"city" text,
	"country" text NOT NULL,
	"description" text NOT NULL,
	"apply_url" text NOT NULL,
	"posted_at" timestamp with time zone,
	"graduate" boolean DEFAULT false NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "feed_job_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "feed_jobs_source_idx" ON "feed_jobs" USING btree ("ats","board","external_id");--> statement-breakpoint
CREATE INDEX "feed_jobs_list_idx" ON "feed_jobs" USING btree ("closed_at","country","first_seen_at");--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_feed_job_id_feed_jobs_id_fk" FOREIGN KEY ("feed_job_id") REFERENCES "public"."feed_jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_user_feed_idx" ON "jobs" USING btree ("user_id","feed_job_id");
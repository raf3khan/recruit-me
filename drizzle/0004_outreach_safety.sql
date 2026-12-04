ALTER TYPE "public"."outreach_status" ADD VALUE 'sending' BEFORE 'sent';--> statement-breakpoint
CREATE TABLE "outreach_sends" (
	"opt_out_token" text PRIMARY KEY NOT NULL,
	"recipient_hash" text NOT NULL,
	"masked" text NOT NULL,
	"sender_hash" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "contacts_email_idx";--> statement-breakpoint
DROP INDEX "contacts_domain_idx";--> statement-breakpoint
CREATE INDEX "outreach_sends_recipient_idx" ON "outreach_sends" USING btree ("recipient_hash","sent_at");--> statement-breakpoint
CREATE UNIQUE INDEX "contacts_domain_email_idx" ON "contacts" USING btree ("domain","email");--> statement-breakpoint
CREATE INDEX "contacts_hash_idx" ON "contacts" USING btree ("email_hash");
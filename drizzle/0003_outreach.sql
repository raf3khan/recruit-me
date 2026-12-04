CREATE TYPE "public"."contact_kind" AS ENUM('person', 'role_inbox');--> statement-breakpoint
CREATE TYPE "public"."contact_source" AS ENUM('job_post', 'company_site');--> statement-breakpoint
CREATE TYPE "public"."mail_provider" AS ENUM('mock', 'google', 'microsoft');--> statement-breakpoint
CREATE TYPE "public"."outreach_status" AS ENUM('draft', 'sent', 'failed');--> statement-breakpoint
CREATE TYPE "public"."suppression_reason" AS ENUM('opt_out', 'bounce', 'manual');--> statement-breakpoint
CREATE TABLE "contact_lookups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"domain" text NOT NULL,
	"user_id" uuid,
	"finder" text NOT NULL,
	"credits" integer DEFAULT 0 NOT NULL,
	"found" integer DEFAULT 0 NOT NULL,
	"ran_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"email_hash" text NOT NULL,
	"name" text,
	"role" text,
	"kind" "contact_kind" NOT NULL,
	"company" text NOT NULL,
	"domain" text NOT NULL,
	"source_url" text NOT NULL,
	"source_kind" "contact_source" NOT NULL,
	"found_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "mail_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider" "mail_provider" NOT NULL,
	"account_email" text NOT NULL,
	"token_enc" text,
	"scope" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "outreach_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"job_id" uuid NOT NULL,
	"contact_id" uuid,
	"recipient_email" text NOT NULL,
	"recipient_hash" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"warnings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "outreach_status" DEFAULT 'draft' NOT NULL,
	"sender" text,
	"provider_message_id" text,
	"opt_out_token" text NOT NULL,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suppressions" (
	"email_hash" text PRIMARY KEY NOT NULL,
	"reason" "suppression_reason" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contact_lookups" ADD CONSTRAINT "contact_lookups_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mail_connections" ADD CONSTRAINT "mail_connections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_emails" ADD CONSTRAINT "outreach_emails_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_emails" ADD CONSTRAINT "outreach_emails_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_emails" ADD CONSTRAINT "outreach_emails_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contact_lookups_domain_idx" ON "contact_lookups" USING btree ("domain","ran_at");--> statement-breakpoint
CREATE INDEX "contact_lookups_user_idx" ON "contact_lookups" USING btree ("user_id","ran_at");--> statement-breakpoint
CREATE UNIQUE INDEX "contacts_email_idx" ON "contacts" USING btree ("email");--> statement-breakpoint
CREATE INDEX "contacts_domain_idx" ON "contacts" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "mail_connections_user_idx" ON "mail_connections" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "outreach_job_idx" ON "outreach_emails" USING btree ("job_id");--> statement-breakpoint
CREATE UNIQUE INDEX "outreach_token_idx" ON "outreach_emails" USING btree ("opt_out_token");--> statement-breakpoint
CREATE INDEX "outreach_user_sent_idx" ON "outreach_emails" USING btree ("user_id","sent_at");--> statement-breakpoint
CREATE INDEX "outreach_recipient_idx" ON "outreach_emails" USING btree ("recipient_hash","sent_at");
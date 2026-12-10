CREATE TABLE "course_access" (
	"track" text PRIMARY KEY,
	"login_hash" text NOT NULL UNIQUE,
	"password_hash" text NOT NULL,
	"version" uuid DEFAULT gen_random_uuid() NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "course_sessions" (
	"token_hash" text PRIMARY KEY,
	"track" text NOT NULL,
	"version" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "language_enrollments" ADD COLUMN "request_status" text DEFAULT 'new' NOT NULL;--> statement-breakpoint
ALTER TABLE "language_enrollments" ADD COLUMN "status_history" jsonb DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE "travel_requests" ADD COLUMN "notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "travel_requests" ADD COLUMN "request_status" text DEFAULT 'new' NOT NULL;--> statement-breakpoint
ALTER TABLE "travel_requests" ADD COLUMN "status_history" jsonb DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE "course_sessions" ADD CONSTRAINT "course_sessions_track_course_access_track_fkey" FOREIGN KEY ("track") REFERENCES "course_access"("track") ON DELETE CASCADE;
--> statement-breakpoint
UPDATE "language_enrollments"
SET "request_status" = CASE
	WHEN "paid_at" IS NOT NULL THEN 'paid'
	WHEN "payment_stage" = 'awaiting' THEN 'awaiting'
	WHEN "payment_stage" = 'received' THEN 'processing'
	ELSE 'new'
END
WHERE "paid_at" IS NOT NULL OR "payment_stage" <> 'new';

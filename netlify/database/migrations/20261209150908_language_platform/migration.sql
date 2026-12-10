CREATE TABLE "language_modules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"track" text NOT NULL,
	"position" integer NOT NULL,
	"content" jsonb NOT NULL,
	"published" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "language_enrollments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"reference" text NOT NULL UNIQUE,
	"submission_key" uuid NOT NULL UNIQUE,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"track" text NOT NULL,
	"price" integer NOT NULL,
	"days" text[] NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"timezone" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notified_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"identity_id" uuid UNIQUE,
	"login" text,
	"active" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "language_progress" (
	"enrollment_id" uuid,
	"module_id" uuid,
	"score" integer NOT NULL,
	"total" integer NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "language_progress_pkey" PRIMARY KEY("enrollment_id","module_id")
);
--> statement-breakpoint
CREATE TABLE "language_rate_limits" (
	"key" text PRIMARY KEY,
	"requests" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "language_progress" ADD CONSTRAINT "language_progress_enrollment_id_language_enrollments_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "language_enrollments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "language_progress" ADD CONSTRAINT "language_progress_module_id_language_modules_id_fkey" FOREIGN KEY ("module_id") REFERENCES "language_modules"("id") ON DELETE CASCADE;
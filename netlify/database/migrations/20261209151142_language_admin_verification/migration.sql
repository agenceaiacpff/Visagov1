CREATE TABLE "language_managers" (
	"identity_id" uuid PRIMARY KEY,
	"code_hash" text,
	"expires_at" timestamp with time zone,
	"verified_at" timestamp with time zone
);

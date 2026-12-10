CREATE TABLE student_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL,
 login text NOT NULL UNIQUE,
 password_hash text NOT NULL,
 track text NOT NULL,
 enabled boolean NOT NULL DEFAULT true,
 version uuid NOT NULL DEFAULT gen_random_uuid(),
 expires_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE student_sessions (
 token_hash text PRIMARY KEY,
 account_id uuid NOT NULL,
 version uuid NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE TABLE student_progress (
 account_id uuid NOT NULL,
 module_id uuid NOT NULL,
 score integer NOT NULL,
 total integer NOT NULL,
 completed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,module_id)
);
ALTER TABLE student_sessions ADD CONSTRAINT student_sessions_account_id_student_accounts_id_fkey FOREIGN KEY (account_id) REFERENCES student_accounts(id) ON DELETE CASCADE;
ALTER TABLE student_progress ADD CONSTRAINT student_progress_account_id_student_accounts_id_fkey FOREIGN KEY (account_id) REFERENCES student_accounts(id) ON DELETE CASCADE;
ALTER TABLE student_progress ADD CONSTRAINT student_progress_module_id_language_modules_id_fkey FOREIGN KEY (module_id) REFERENCES language_modules(id) ON DELETE CASCADE;
-- Les anciens accès partagés ne sont plus utilisables, même après retour à un ancien déploiement.
UPDATE course_access SET enabled = false, version = gen_random_uuid();
DELETE FROM course_sessions;


-- Skema PostgreSQL SATURIA (dibuat otomatis dari server/db.ts: npm run db:schema)

CREATE TABLE IF NOT EXISTS "users" (
  "id" TEXT NOT NULL DEFAULT '',
  "full_name" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "password_hash" TEXT NOT NULL DEFAULT '',
  "password_salt" TEXT NOT NULL DEFAULT '',
  "platform_role" TEXT NOT NULL DEFAULT '',
  "email_verified" BOOLEAN NOT NULL DEFAULT FALSE,
  "onboarding_completed" BOOLEAN NOT NULL DEFAULT FALSE,
  "primary_purpose" TEXT,
  "plan" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "user_profiles" (
  "user_id" TEXT NOT NULL DEFAULT '',
  "headline" TEXT NOT NULL DEFAULT '',
  "bio" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "location" TEXT NOT NULL DEFAULT '',
  "avatar_url" TEXT NOT NULL DEFAULT '',
  "timezone" TEXT NOT NULL DEFAULT '',
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("user_id"),
  CONSTRAINT "fk_user_profiles_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_user_profiles_user_id" ON "user_profiles" ("user_id");

CREATE TABLE IF NOT EXISTS "sessions" (
  "token" TEXT NOT NULL DEFAULT '',
  "user_id" TEXT NOT NULL DEFAULT '',
  "remember_me" BOOLEAN NOT NULL DEFAULT FALSE,
  "expires_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("token"),
  CONSTRAINT "fk_sessions_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_sessions_user_id" ON "sessions" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_sessions_expires_at" ON "sessions" ("expires_at");

CREATE TABLE IF NOT EXISTS "verification_tokens" (
  "email" TEXT NOT NULL DEFAULT '',
  "code" TEXT NOT NULL DEFAULT '',
  "expires_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("email")
);

CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
  "email" TEXT NOT NULL DEFAULT '',
  "token" TEXT NOT NULL DEFAULT '',
  "expires_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("token")
);
CREATE INDEX IF NOT EXISTS "idx_password_reset_tokens_email" ON "password_reset_tokens" ("email");

CREATE TABLE IF NOT EXISTS "workspaces" (
  "id" TEXT NOT NULL DEFAULT '',
  "name" TEXT NOT NULL DEFAULT '',
  "slug" TEXT NOT NULL DEFAULT '',
  "type" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "currency" TEXT NOT NULL DEFAULT '',
  "industry" TEXT NOT NULL DEFAULT '',
  "owner_id" TEXT NOT NULL DEFAULT '',
  "verification_status" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_workspaces_slug" ON "workspaces" ("slug");
CREATE INDEX IF NOT EXISTS "idx_workspaces_owner_id" ON "workspaces" ("owner_id");

CREATE TABLE IF NOT EXISTS "workspace_members" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "user_id" TEXT NOT NULL DEFAULT '',
  "role" TEXT NOT NULL DEFAULT '',
  "department" TEXT,
  "joined_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_workspace_members_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE,
  CONSTRAINT "fk_workspace_members_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_workspace_members_workspace_id" ON "workspace_members" ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_workspace_members_user_id" ON "workspace_members" ("user_id");

CREATE TABLE IF NOT EXISTS "workspace_invitations" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "role" TEXT NOT NULL DEFAULT '',
  "invited_by" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_workspace_invitations_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_workspace_invitations_workspace_id" ON "workspace_invitations" ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_workspace_invitations_email" ON "workspace_invitations" ("email");

CREATE TABLE IF NOT EXISTS "projects" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "name" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT '',
  "progress" INTEGER NOT NULL DEFAULT 0,
  "deadline" TEXT NOT NULL DEFAULT '',
  "department" TEXT,
  "member_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "created_by" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_projects_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_projects_workspace_id" ON "projects" ("workspace_id");

CREATE TABLE IF NOT EXISTS "tasks" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "project_id" TEXT,
  "title" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT '',
  "priority" TEXT NOT NULL DEFAULT '',
  "assignee_id" TEXT,
  "due_date" TEXT NOT NULL DEFAULT '',
  "estimated_minutes" INTEGER NOT NULL DEFAULT 0,
  "logged_minutes" INTEGER NOT NULL DEFAULT 0,
  "attachments" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "comments" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "created_by" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_tasks_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_tasks_workspace_id" ON "tasks" ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_tasks_assignee_id" ON "tasks" ("assignee_id");
CREATE INDEX IF NOT EXISTS "idx_tasks_project_id" ON "tasks" ("project_id");

CREATE TABLE IF NOT EXISTS "goals" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "title" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "current_value" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "target_value" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "unit" TEXT NOT NULL DEFAULT '',
  "deadline" TEXT NOT NULL DEFAULT '',
  "owner_id" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_goals_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_goals_workspace_id" ON "goals" ("workspace_id");

CREATE TABLE IF NOT EXISTS "time_entries" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "task_id" TEXT,
  "task_title" TEXT NOT NULL DEFAULT '',
  "user_id" TEXT NOT NULL DEFAULT '',
  "minutes" INTEGER NOT NULL DEFAULT 0,
  "note" TEXT NOT NULL DEFAULT '',
  "logged_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_time_entries_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_time_entries_workspace_id" ON "time_entries" ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_time_entries_user_id" ON "time_entries" ("user_id");

CREATE TABLE IF NOT EXISTS "business_profiles" (
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "business_name" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "logo_url" TEXT NOT NULL DEFAULT '',
  "cover_url" TEXT NOT NULL DEFAULT '',
  "contact_email" TEXT NOT NULL DEFAULT '',
  "contact_phone" TEXT NOT NULL DEFAULT '',
  "address" TEXT NOT NULL DEFAULT '',
  "operating_hours" TEXT NOT NULL DEFAULT '',
  "is_public" BOOLEAN NOT NULL DEFAULT FALSE,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("workspace_id"),
  CONSTRAINT "fk_business_profiles_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_business_profiles_workspace_id" ON "business_profiles" ("workspace_id");

CREATE TABLE IF NOT EXISTS "suppliers" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "name" TEXT NOT NULL DEFAULT '',
  "contact_name" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "lead_time_days" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_suppliers_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_suppliers_workspace_id" ON "suppliers" ("workspace_id");

CREATE TABLE IF NOT EXISTS "products" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "sku" TEXT NOT NULL DEFAULT '',
  "name" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "price" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "cost" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "stock" INTEGER NOT NULL DEFAULT 0,
  "min_stock" INTEGER NOT NULL DEFAULT 0,
  "image_url" TEXT NOT NULL DEFAULT '',
  "supplier_id" TEXT,
  "status" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_products_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_products_workspace_id" ON "products" ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_products_workspace_id_sku" ON "products" ("workspace_id", "sku");

CREATE TABLE IF NOT EXISTS "customers" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "name" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "company" TEXT NOT NULL DEFAULT '',
  "notes" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_customers_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_customers_workspace_id" ON "customers" ("workspace_id");

CREATE TABLE IF NOT EXISTS "orders" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "order_number" TEXT NOT NULL DEFAULT '',
  "customer_id" TEXT,
  "customer_name" TEXT NOT NULL DEFAULT '',
  "items" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "total_amount" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT '',
  "notes" TEXT NOT NULL DEFAULT '',
  "created_by" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_orders_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_orders_workspace_id" ON "orders" ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_orders_workspace_id_created_at" ON "orders" ("workspace_id", "created_at");

CREATE TABLE IF NOT EXISTS "stock_movements" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "product_id" TEXT NOT NULL DEFAULT '',
  "product_name" TEXT NOT NULL DEFAULT '',
  "type" TEXT NOT NULL DEFAULT '',
  "quantity_delta" INTEGER NOT NULL DEFAULT 0,
  "previous_stock" INTEGER NOT NULL DEFAULT 0,
  "new_stock" INTEGER NOT NULL DEFAULT 0,
  "reason" TEXT NOT NULL DEFAULT '',
  "reference_id" TEXT,
  "actor_id" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_stock_movements_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_stock_movements_workspace_id" ON "stock_movements" ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_stock_movements_product_id" ON "stock_movements" ("product_id");

CREATE TABLE IF NOT EXISTS "financial_transactions" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "type" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "amount" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "description" TEXT NOT NULL DEFAULT '',
  "account_name" TEXT NOT NULL DEFAULT '',
  "date" TEXT NOT NULL DEFAULT '',
  "reference_id" TEXT,
  "created_by" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_financial_transactions_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_financial_transactions_workspace_id" ON "financial_transactions" ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_financial_transactions_workspace_id_date" ON "financial_transactions" ("workspace_id", "date");

CREATE TABLE IF NOT EXISTS "budgets" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "limit_amount" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "period" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_budgets_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_budgets_workspace_id" ON "budgets" ("workspace_id");

CREATE TABLE IF NOT EXISTS "receivables_payables" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "kind" TEXT NOT NULL DEFAULT '',
  "counterparty" TEXT NOT NULL DEFAULT '',
  "amount" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "due_date" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT '',
  "notes" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_receivables_payables_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_receivables_payables_workspace_id" ON "receivables_payables" ("workspace_id");

CREATE TABLE IF NOT EXISTS "marketplace_listings" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT NOT NULL DEFAULT '',
  "kind" TEXT NOT NULL DEFAULT '',
  "title" TEXT NOT NULL DEFAULT '',
  "seller_name" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "price_label" TEXT NOT NULL DEFAULT '',
  "numeric_price" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "location" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "image_url" TEXT NOT NULL DEFAULT '',
  "verified" BOOLEAN NOT NULL DEFAULT FALSE,
  "moderation_status" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_marketplace_listings_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_marketplace_listings_workspace_id" ON "marketplace_listings" ("workspace_id");

CREATE TABLE IF NOT EXISTS "marketplace_inquiries" (
  "id" TEXT NOT NULL DEFAULT '',
  "listing_id" TEXT NOT NULL DEFAULT '',
  "listing_title" TEXT NOT NULL DEFAULT '',
  "target_workspace_id" TEXT NOT NULL DEFAULT '',
  "sender_name" TEXT NOT NULL DEFAULT '',
  "sender_email" TEXT NOT NULL DEFAULT '',
  "sender_workspace_name" TEXT NOT NULL DEFAULT '',
  "message" TEXT NOT NULL DEFAULT '',
  "inquiry_type" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT '',
  "response_note" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_marketplace_inquiries_listing_id" FOREIGN KEY ("listing_id") REFERENCES "marketplace_listings" ("id") ON DELETE CASCADE,
  CONSTRAINT "fk_marketplace_inquiries_target_workspace_id" FOREIGN KEY ("target_workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_marketplace_inquiries_listing_id" ON "marketplace_inquiries" ("listing_id");
CREATE INDEX IF NOT EXISTS "idx_marketplace_inquiries_target_workspace_id" ON "marketplace_inquiries" ("target_workspace_id");

CREATE TABLE IF NOT EXISTS "communities" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT,
  "name" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "cover_url" TEXT NOT NULL DEFAULT '',
  "member_count" INTEGER NOT NULL DEFAULT 0,
  "moderation_status" TEXT NOT NULL DEFAULT '',
  "created_by" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_communities_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_communities_workspace_id" ON "communities" ("workspace_id");

CREATE TABLE IF NOT EXISTS "community_members" (
  "id" TEXT NOT NULL DEFAULT '',
  "community_id" TEXT NOT NULL DEFAULT '',
  "user_id" TEXT NOT NULL DEFAULT '',
  "role" TEXT NOT NULL DEFAULT '',
  "joined_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_community_members_community_id" FOREIGN KEY ("community_id") REFERENCES "communities" ("id") ON DELETE CASCADE,
  CONSTRAINT "fk_community_members_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_community_members_community_id" ON "community_members" ("community_id");
CREATE INDEX IF NOT EXISTS "idx_community_members_user_id" ON "community_members" ("user_id");

CREATE TABLE IF NOT EXISTS "community_posts" (
  "id" TEXT NOT NULL DEFAULT '',
  "community_id" TEXT NOT NULL DEFAULT '',
  "author_id" TEXT NOT NULL DEFAULT '',
  "author_name" TEXT NOT NULL DEFAULT '',
  "kind" TEXT NOT NULL DEFAULT '',
  "title" TEXT NOT NULL DEFAULT '',
  "body" TEXT NOT NULL DEFAULT '',
  "likes" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_community_posts_community_id" FOREIGN KEY ("community_id") REFERENCES "communities" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_community_posts_community_id" ON "community_posts" ("community_id");

CREATE TABLE IF NOT EXISTS "community_events" (
  "id" TEXT NOT NULL DEFAULT '',
  "community_id" TEXT NOT NULL DEFAULT '',
  "title" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "event_date" TEXT NOT NULL DEFAULT '',
  "location" TEXT NOT NULL DEFAULT '',
  "capacity" INTEGER NOT NULL DEFAULT 0,
  "registered_user_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "created_by" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_community_events_community_id" FOREIGN KEY ("community_id") REFERENCES "communities" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_community_events_community_id" ON "community_events" ("community_id");

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" TEXT NOT NULL DEFAULT '',
  "user_id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT,
  "title" TEXT NOT NULL DEFAULT '',
  "message" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '',
  "read" BOOLEAN NOT NULL DEFAULT FALSE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_notifications_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE,
  CONSTRAINT "fk_notifications_workspace_id" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "idx_notifications_user_id" ON "notifications" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_notifications_workspace_id" ON "notifications" ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_notifications_user_id_read" ON "notifications" ("user_id", "read");

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" TEXT NOT NULL DEFAULT '',
  "workspace_id" TEXT,
  "actor_id" TEXT NOT NULL DEFAULT '',
  "actor_email" TEXT NOT NULL DEFAULT '',
  "action" TEXT NOT NULL DEFAULT '',
  "entity_type" TEXT NOT NULL DEFAULT '',
  "entity_id" TEXT NOT NULL DEFAULT '',
  "summary" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "ord" DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "idx_audit_logs_workspace_id" ON "audit_logs" ("workspace_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_users_email_lower" ON "users" (lower("email"));


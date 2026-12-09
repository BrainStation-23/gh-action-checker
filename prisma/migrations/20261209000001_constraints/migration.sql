-- Hand-written constraints Prisma cannot declare in schema.prisma (SQLite).
-- SQLite cannot add a CHECK to an existing table, so the tables are rebuilt with the checks.
-- Keep this file's rules if migrations are ever regenerated. Overlap (LM-E-03) is enforced in
-- the leave-request repository/service inside the exclusive transaction, not in SQL.

PRAGMA foreign_keys = OFF;

-- employees
CREATE TABLE "new_employees" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employee_code" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "manager_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "employees_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "employees" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "employees_role_check" CHECK ("role" IN ('employee', 'manager')),
    CONSTRAINT "employees_not_own_manager_check" CHECK ("manager_id" IS NULL OR "manager_id" <> "id"),
    CONSTRAINT "employees_lengths_check" CHECK (length("employee_code") BETWEEN 1 AND 20 AND length("full_name") BETWEEN 1 AND 120 AND length("email") <= 254),
    CONSTRAINT "employees_email_lower_check" CHECK ("email" = lower("email"))
);
INSERT INTO "new_employees" SELECT * FROM "employees";
DROP TABLE "employees";
ALTER TABLE "new_employees" RENAME TO "employees";
CREATE UNIQUE INDEX "employees_employee_code_key" ON "employees"("employee_code");
CREATE UNIQUE INDEX "employees_email_key" ON "employees"("email");
CREATE UNIQUE INDEX "employees_email_lower_key" ON "employees"(lower("email"));
CREATE INDEX "employees_manager_id_idx" ON "employees"("manager_id");

-- leave_types
CREATE TABLE "new_leave_types" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "days_per_year" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "leave_types_days_per_year_check" CHECK ("days_per_year" BETWEEN 1 AND 365),
    CONSTRAINT "leave_types_name_length_check" CHECK (length("name") BETWEEN 1 AND 50 AND length("name_key") BETWEEN 1 AND 50),
    CONSTRAINT "leave_types_name_key_lower_check" CHECK ("name_key" = lower("name_key") AND "name_key" = trim("name_key"))
);
INSERT INTO "new_leave_types" SELECT * FROM "leave_types";
DROP TABLE "leave_types";
ALTER TABLE "new_leave_types" RENAME TO "leave_types";
CREATE UNIQUE INDEX "leave_types_name_key_key" ON "leave_types"("name_key");

-- leave_balances
CREATE TABLE "new_leave_balances" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employee_id" TEXT NOT NULL,
    "leave_type_id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "allocated_days" REAL NOT NULL,
    "used_days" REAL NOT NULL DEFAULT 0,
    "reserved_days" REAL NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "leave_balances_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "leave_balances_leave_type_id_fkey" FOREIGN KEY ("leave_type_id") REFERENCES "leave_types" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "leave_balances_year_check" CHECK ("year" BETWEEN 2000 AND 2100),
    CONSTRAINT "leave_balances_non_negative_check" CHECK ("allocated_days" >= 0 AND "used_days" >= 0 AND "reserved_days" >= 0),
    CONSTRAINT "leave_balances_no_overspend_check" CHECK ("used_days" + "reserved_days" <= "allocated_days")
);
INSERT INTO "new_leave_balances" SELECT * FROM "leave_balances";
DROP TABLE "leave_balances";
ALTER TABLE "new_leave_balances" RENAME TO "leave_balances";
CREATE UNIQUE INDEX "leave_balances_employee_id_leave_type_id_year_key" ON "leave_balances"("employee_id", "leave_type_id", "year");
CREATE INDEX "leave_balances_leave_type_id_idx" ON "leave_balances"("leave_type_id");

-- leave_requests
CREATE TABLE "new_leave_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employee_id" TEXT NOT NULL,
    "leave_type_id" TEXT NOT NULL,
    "from_date" DATETIME NOT NULL,
    "to_date" DATETIME NOT NULL,
    "working_days" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "decided_by" TEXT,
    "decision_comment" TEXT,
    "decided_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "leave_requests_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "leave_requests_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "employees" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "leave_requests_leave_type_id_fkey" FOREIGN KEY ("leave_type_id") REFERENCES "leave_types" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "leave_requests_dates_check" CHECK ("from_date" <= "to_date"),
    CONSTRAINT "leave_requests_working_days_check" CHECK ("working_days" > 0),
    CONSTRAINT "leave_requests_reason_check" CHECK (length("reason") BETWEEN 1 AND 500),
    CONSTRAINT "leave_requests_comment_check" CHECK ("decision_comment" IS NULL OR length("decision_comment") <= 500),
    CONSTRAINT "leave_requests_status_check" CHECK ("status" IN ('pending', 'approved', 'rejected', 'cancelled')),
    CONSTRAINT "leave_requests_decider_required_check" CHECK ("status" IN ('pending', 'cancelled') OR "decided_by" IS NOT NULL),
    CONSTRAINT "leave_requests_decider_not_owner_check" CHECK ("decided_by" IS NULL OR "decided_by" <> "employee_id")
);
INSERT INTO "new_leave_requests" SELECT * FROM "leave_requests";
DROP TABLE "leave_requests";
ALTER TABLE "new_leave_requests" RENAME TO "leave_requests";
CREATE INDEX "leave_requests_employee_id_status_idx" ON "leave_requests"("employee_id", "status");
CREATE INDEX "leave_requests_status_idx" ON "leave_requests"("status");
CREATE INDEX "leave_requests_decided_by_status_idx" ON "leave_requests"("decided_by", "status");

PRAGMA foreign_keys = ON;

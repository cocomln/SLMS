-- ============================================================================
-- Smart Logistics Management System (SLMS) - PostgreSQL 18 Normalized Schema
-- SRS Version 2.0
-- Note: Capacity values are informational administrative estimates only.
-- ============================================================================

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON UPDATE CASCADE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  department VARCHAR(120) DEFAULT 'Logistics Operations',
  status VARCHAR(20) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS branches (
  id SERIAL PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100),
  address TEXT,
  manager_name VARCHAR(120),
  contact_phone VARCHAR(40),
  contact_email VARCHAR(160),
  declared_capacity_m3 NUMERIC(12, 2) NOT NULL CHECK (declared_capacity_m3 > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_branch_access (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  branch_id INTEGER NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, branch_id)
);

CREATE TABLE IF NOT EXISTS vehicles (
  id SERIAL PRIMARY KEY,
  registration_number VARCHAR(40) NOT NULL UNIQUE,
  category VARCHAR(80) NOT NULL,
  model VARCHAR(120) NOT NULL,
  declared_capacity_m3 NUMERIC(10, 2) NOT NULL CHECK (declared_capacity_m3 > 0),
  branch_id INTEGER NOT NULL REFERENCES branches(id) ON UPDATE CASCADE,
  availability_status VARCHAR(30) NOT NULL DEFAULT 'Available'
    CHECK (availability_status IN ('Available', 'Assigned', 'Maintenance', 'Deactivated')),
  maintenance_status VARCHAR(30) NOT NULL DEFAULT 'Up to Date'
    CHECK (maintenance_status IN ('Up to Date', 'Due Soon', 'In Service', 'Overdue')),
  registration_expiry DATE,
  last_maintenance_date DATE,
  next_maintenance_date DATE,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cargo_categories (
  id SERIAL PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cargo_items (
  id SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES cargo_categories(id) ON UPDATE CASCADE,
  sku_code VARCHAR(50) UNIQUE,
  item_name VARCHAR(180) NOT NULL,
  length_cm NUMERIC(10, 2) NOT NULL CHECK (length_cm > 0),
  width_cm NUMERIC(10, 2) NOT NULL CHECK (width_cm > 0),
  height_cm NUMERIC(10, 2) NOT NULL CHECK (height_cm > 0),
  unit_volume_m3 NUMERIC(12, 6) NOT NULL CHECK (unit_volume_m3 > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cargo_records (
  id SERIAL PRIMARY KEY,
  record_code VARCHAR(40) NOT NULL UNIQUE,
  category_id INTEGER NOT NULL REFERENCES cargo_categories(id) ON UPDATE CASCADE,
  cargo_item_id INTEGER REFERENCES cargo_items(id) ON DELETE SET NULL,
  description VARCHAR(255) NOT NULL,
  length_cm NUMERIC(10, 2) NOT NULL CHECK (length_cm > 0),
  width_cm NUMERIC(10, 2) NOT NULL CHECK (width_cm > 0),
  height_cm NUMERIC(10, 2) NOT NULL CHECK (height_cm > 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  package_volume_m3 NUMERIC(12, 6) NOT NULL CHECK (package_volume_m3 > 0),
  total_volume_m3 NUMERIC(14, 4) NOT NULL CHECK (total_volume_m3 > 0),
  branch_id INTEGER NOT NULL REFERENCES branches(id) ON UPDATE CASCADE,
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'Recorded'
    CHECK (status IN ('Recorded', 'Assigned', 'Hold', 'Archived')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS capacity_snapshots (
  id SERIAL PRIMARY KEY,
  entity_type VARCHAR(20) NOT NULL CHECK (entity_type IN ('Branch', 'Vehicle')),
  branch_id INTEGER REFERENCES branches(id) ON DELETE CASCADE,
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE CASCADE,
  declared_capacity_m3 NUMERIC(12, 2) NOT NULL CHECK (declared_capacity_m3 > 0),
  aggregate_volume_m3 NUMERIC(14, 4) NOT NULL CHECK (aggregate_volume_m3 >= 0),
  remaining_capacity_m3 NUMERIC(14, 4) NOT NULL,
  utilization_pct NUMERIC(8, 2) NOT NULL,
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS maintenance_records (
  id SERIAL PRIMARY KEY,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_type VARCHAR(150) NOT NULL,
  service_date DATE NOT NULL,
  next_due_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'Scheduled'
    CHECK (status IN ('Scheduled', 'In Progress', 'Completed', 'Overdue')),
  notes TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  actor_name VARCHAR(120) NOT NULL DEFAULT 'System',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  performed_by VARCHAR(120) NOT NULL,
  role_name VARCHAR(50) NOT NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  organization_name VARCHAR(180) NOT NULL DEFAULT 'SLMS Commercial Freight Administration',
  capacity_warning_threshold_pct INTEGER NOT NULL DEFAULT 85 CHECK (capacity_warning_threshold_pct BETWEEN 50 AND 100),
  maintenance_reminder_days INTEGER NOT NULL DEFAULT 14 CHECK (maintenance_reminder_days BETWEEN 1 AND 90),
  default_volume_unit VARCHAR(16) NOT NULL DEFAULT 'm³',
  dimension_input_unit VARCHAR(16) NOT NULL DEFAULT 'cm',
  enable_live_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast administrative search & filtering
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_user_branch_user ON user_branch_access(user_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_branch ON vehicles(branch_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_status ON vehicles(availability_status, maintenance_status);
CREATE INDEX IF NOT EXISTS idx_cargo_records_branch ON cargo_records(branch_id);
CREATE INDEX IF NOT EXISTS idx_cargo_records_vehicle ON cargo_records(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_cargo_records_category ON cargo_records(category_id);
CREATE INDEX IF NOT EXISTS idx_cargo_records_status_created ON cargo_records(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_maintenance_vehicle ON maintenance_records(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);

-- ============================================================================
-- Smart Logistics Management System (SLMS) - Reference Seed Data (SQL)
-- Note: User passwords are seeded with secure bcrypt hashes via server/scripts/initDb.js
-- ============================================================================

INSERT INTO roles (name, description) VALUES
  ('Administrator', 'Full administrative control over branches, fleet, cargo, users, audit logs, and system settings.'),
  ('Logistics Manager', 'Manages branch operations, fleet administrative records, maintenance schedules, and cargo records.'),
  ('Inventory Manager', 'Manages cargo categories, cargo inventory records, and administrative capacity summaries.'),
  ('General User', 'Read-only administrative visibility across assigned branches, inventory history, and reports.')
ON CONFLICT (name) DO NOTHING;

INSERT INTO system_settings (id, organization_name, capacity_warning_threshold_pct, maintenance_reminder_days)
VALUES (1, 'SLMS Commercial Freight Administration', 85, 14)
ON CONFLICT (id) DO NOTHING;

INSERT INTO branches (code, name, city, state, address, manager_name, contact_phone, contact_email, declared_capacity_m3, status) VALUES
  ('BR-MUM-01', 'Mumbai West Distribution Hub', 'Mumbai', 'Maharashtra', 'Plot 14, MIDC Industrial Estate, Andheri East, Mumbai 400093', 'Rohan Deshmukh', '+91-22-4890-1120', 'mumbai.hub@slms-freight.example', 1850.00, 'Active'),
  ('BR-DEL-02', 'Delhi NCR North Freight Terminal', 'Gurugram', 'Haryana', 'Sector 18 Logistics Park, NH-48, Gurugram 122015', 'Meera Kapoor', '+91-124-402-7780', 'ncr.terminal@slms-freight.example', 2200.00, 'Active'),
  ('BR-BLR-03', 'Bengaluru South Commercial Depot', 'Bengaluru', 'Karnataka', 'Hosur Road Freight Corridor, Bommasandra, Bengaluru 560099', 'Vikram Nair', '+91-80-4115-3390', 'blr.depot@slms-freight.example', 1450.00, 'Active'),
  ('BR-CHN-04', 'Chennai Portside Warehouse', 'Chennai', 'Tamil Nadu', 'Ennore Express Commercial Zone, Chennai 600057', 'Kavitha Sundaram', '+91-44-2590-8812', 'chennai.port@slms-freight.example', 1100.00, 'Active'),
  ('BR-PUN-05', 'Pune Chakan Regional Annex', 'Pune', 'Maharashtra', 'Phase II Chakan Industrial Area, Pune 410501', 'Siddharth Kulkarni', '+91-20-6674-2201', 'pune.annex@slms-freight.example', 750.00, 'Inactive')
ON CONFLICT (code) DO NOTHING;

INSERT INTO cargo_categories (code, name, description) VALUES
  ('CAT-ELEC', 'Consumer Electronics', 'Packaged commercial electronics and peripherals'),
  ('CAT-RETL', 'Packaged Retail Goods', 'Cartoned FMCG and dry retail merchandise'),
  ('CAT-INDS', 'Industrial Equipment', 'Crated commercial machinery parts and tools'),
  ('CAT-TEXT', 'Textiles & Apparel', 'Baled and boxed garment shipments'),
  ('CAT-COLD', 'Cold-Chain Produce', 'Temperature-controlled commercial food cartons')
ON CONFLICT (code) DO NOTHING;

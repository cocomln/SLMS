import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function initDatabase() {
  const schemaPath = path.resolve(__dirname, '../../database/schema.sql');
  const seedPath = path.resolve(__dirname, '../../database/seed.sql');

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const seedSql = fs.readFileSync(seedPath, 'utf8');

  console.log('Applying PostgreSQL schema...');
  await pool.query(schemaSql);

  console.log('Applying reference seed data...');
  await pool.query(seedSql);

  await withTransaction(async (client) => {
    const existingUsers = await client.query(`SELECT COUNT(*)::int AS count FROM users`);
    if (existingUsers.rows[0].count === 0) {
      console.log('Seeding users with bcrypt password hashes...');
      const rolesRes = await client.query(`SELECT id, name FROM roles`);
      const roleIdByName = Object.fromEntries(rolesRes.rows.map((r) => [r.name, r.id]));

      const branchesRes = await client.query(`SELECT id, code FROM branches ORDER BY id ASC`);
      const branchIdByCode = Object.fromEntries(branchesRes.rows.map((b) => [b.code, b.id]));
      const allBranchIds = branchesRes.rows.map((b) => b.id);

      const demoUsers = [
        {
          fullName: 'Aarav Mehta',
          email: 'admin@slms.local',
          pass: 'Admin@123',
          role: 'Administrator',
          department: 'Enterprise Operations',
          status: 'Active',
          branches: allBranchIds,
        },
        {
          fullName: 'Priya Sharma',
          email: 'logistics@slms.local',
          pass: 'Logistics@123',
          role: 'Logistics Manager',
          department: 'Fleet & Branch Administration',
          status: 'Active',
          branches: [branchIdByCode['BR-MUM-01'], branchIdByCode['BR-DEL-02'], branchIdByCode['BR-BLR-03']],
        },
        {
          fullName: 'Karan Verma',
          email: 'inventory@slms.local',
          pass: 'Inventory@123',
          role: 'Inventory Manager',
          department: 'Cargo & Warehouse Records',
          status: 'Active',
          branches: [branchIdByCode['BR-MUM-01'], branchIdByCode['BR-BLR-03'], branchIdByCode['BR-CHN-04']],
        },
        {
          fullName: 'Neha Joshi',
          email: 'viewer@slms.local',
          pass: 'Viewer@123',
          role: 'General User',
          department: 'Commercial Audit & Planning',
          status: 'Active',
          branches: [branchIdByCode['BR-MUM-01'], branchIdByCode['BR-DEL-02']],
        },
        {
          fullName: 'Devansh Patel',
          email: 'devansh.p@slms.local',
          pass: 'Viewer@123',
          role: 'Inventory Manager',
          department: 'Regional Records',
          status: 'Inactive',
          branches: [branchIdByCode['BR-PUN-05']],
        },
      ];

      for (const u of demoUsers) {
        const hash = await bcrypt.hash(u.pass, 10);
        const uRes = await client.query(
          `INSERT INTO users (role_id, full_name, email, password_hash, department, status)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [roleIdByName[u.role], u.fullName, u.email, hash, u.department, u.status]
        );
        const userId = uRes.rows[0].id;
        for (const bId of u.branches.filter(Boolean)) {
          await client.query(
            `INSERT INTO user_branch_access (user_id, branch_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [userId, bId]
          );
        }
      }
    }

    const existingVehicles = await client.query(`SELECT COUNT(*)::int AS count FROM vehicles`);
    if (existingVehicles.rows[0].count === 0) {
      console.log('Seeding fleet vehicles, maintenance, cargo, notifications, and audit logs...');
      const branchesRes = await client.query(`SELECT id, code FROM branches`);
      const b = Object.fromEntries(branchesRes.rows.map((r) => [r.code, r.id]));

      const vehiclesData = [
        ['MH-02-CF-4812', 'Heavy Box Truck', 'Tata Prima 5530.S', 68.0, b['BR-MUM-01'], 'Available', 'Up to Date', '2027-08-15', '2026-11-12', '2027-02-12', 'Standard enclosed commercial freight box body.'],
        ['MH-02-CF-5190', 'Medium Van', 'Ashok Leyland Partner 6T', 32.5, b['BR-MUM-01'], 'Assigned', 'Up to Date', '2027-05-20', '2026-10-28', '2027-01-28', 'Urban commercial pallet carrier.'],
        ['HR-26-FR-7721', 'Container Carrier', 'BharatBenz 4228R', 85.0, b['BR-DEL-02'], 'Available', 'Due Soon', '2027-11-01', '2026-09-05', '2026-12-18', 'Scheduled quarterly brake and suspension inspection.'],
        ['HR-26-FR-8034', 'Refrigerated Unit', 'Eicher Pro 6028 Reefer', 54.0, b['BR-DEL-02'], 'Maintenance', 'In Service', '2027-06-30', '2026-12-01', '2027-03-01', 'Cooling compressor servicing in workshop.'],
        ['KA-01-LG-3319', 'Heavy Box Truck', 'Volvo FM 420 Rigid', 74.0, b['BR-BLR-03'], 'Available', 'Up to Date', '2028-01-10', '2026-11-22', '2027-02-22', 'Assigned to electronics & packaged freight.'],
        ['TN-04-CT-1904', 'Light Commercial', 'Mahindra Furio 7', 24.0, b['BR-CHN-04'], 'Assigned', 'Overdue', '2027-03-19', '2026-07-15', '2026-11-15', 'Inspection overdue; flagged for administrative follow-up.'],
      ];

      for (const v of vehiclesData) {
        await client.query(
          `INSERT INTO vehicles (registration_number, category, model, declared_capacity_m3, branch_id, availability_status, maintenance_status, registration_expiry, last_maintenance_date, next_maintenance_date, notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          v
        );
      }

      const vRes = await client.query(`SELECT id, registration_number FROM vehicles`);
      const vMap = Object.fromEntries(vRes.rows.map((r) => [r.registration_number, r.id]));

      await client.query(
        `INSERT INTO maintenance_records (vehicle_id, service_type, service_date, next_due_date, status, notes) VALUES
         ($1, 'Refrigeration Unit Servicing', '2026-12-01', '2027-03-01', 'In Progress', 'Compressor gasket replacement and calibration.'),
         ($2, 'Quarterly Preventive Inspection', '2026-09-05', '2026-12-18', 'Scheduled', 'Standard 90-day preventive check.'),
         ($3, 'Annual Safety & Emissions Check', '2026-07-15', '2026-11-15', 'Overdue', 'Pending workshop slot at Chennai depot.')`,
        [vMap['HR-26-FR-8034'], vMap['HR-26-FR-7721'], vMap['TN-04-CT-1904']]
      );

      const catRes = await client.query(`SELECT id, code FROM cargo_categories`);
      const cat = Object.fromEntries(catRes.rows.map((r) => [r.code, r.id]));
      const adminUserRes = await client.query(`SELECT id FROM users WHERE email = 'admin@slms.local'`);
      const invUserRes = await client.query(`SELECT id FROM users WHERE email = 'inventory@slms.local'`);
      const adminId = adminUserRes.rows[0]?.id || null;
      const invId = invUserRes.rows[0]?.id || adminId;

      const cargoRows = [
        ['CRG-2026-1001', cat['CAT-ELEC'], '27-inch Commercial LED Monitors (Palletized)', 120, 100, 140, 28, b['BR-MUM-01'], vMap['MH-02-CF-4812'], 'Recorded', invId],
        ['CRG-2026-1002', cat['CAT-RETL'], 'Assorted Household Dry Goods Cartons', 60, 45, 40, 210, b['BR-MUM-01'], vMap['MH-02-CF-5190'], 'Assigned', invId],
        ['CRG-2026-1003', cat['CAT-INDS'], 'CNC Spindle Assembly Crates', 150, 110, 120, 32, b['BR-DEL-02'], vMap['HR-26-FR-7721'], 'Recorded', invId],
        ['CRG-2026-1004', cat['CAT-COLD'], 'Insulated Dairy & Fresh Produce Boxes', 80, 60, 55, 145, b['BR-DEL-02'], vMap['HR-26-FR-8034'], 'Hold', invId],
        ['CRG-2026-1005', cat['CAT-TEXT'], 'Export Cotton Apparel Master Cartons', 75, 55, 60, 240, b['BR-BLR-03'], vMap['KA-01-LG-3319'], 'Assigned', invId],
        ['CRG-2026-1006', cat['CAT-RETL'], 'Bottled Beverage Shrink-Wrapped Trays', 50, 40, 35, 360, b['BR-CHN-04'], vMap['TN-04-CT-1904'], 'Archived', adminId],
        ['CRG-2026-1007', cat['CAT-ELEC'], 'Enterprise Network Switches (Boxed)', 65, 50, 30, 110, b['BR-BLR-03'], null, 'Recorded', invId],
      ];

      for (const c of cargoRows) {
        const pkgVol = (c[3] * c[4] * c[5]) / 1_000_000;
        const totVol = pkgVol * c[6];
        await client.query(
          `INSERT INTO cargo_records
            (record_code, category_id, description, length_cm, width_cm, height_cm, quantity, package_volume_m3, total_volume_m3, branch_id, vehicle_id, status, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [c[0], c[1], c[2], c[3], c[4], c[5], c[6], pkgVol, totVol, c[7], c[8], c[9], c[10]]
        );
      }

      await client.query(
        `INSERT INTO notifications (type, title, message, actor_name, is_read) VALUES
         ('maintenance', 'Maintenance Reminder: TN-04-CT-1904', 'Annual Safety & Emissions Check for Mahindra Furio 7 (Chennai Portside Warehouse) is overdue since 2026-11-15.', 'System Scheduler', FALSE),
         ('cargo', 'New Cargo Record CRG-2026-1007', 'Karan Verma recorded 110 units of Enterprise Network Switches at Bengaluru South Commercial Depot.', 'Karan Verma', FALSE),
         ('admin', 'Administrator Announcement: Q4 Audit Review', 'All regional managers should verify declared branch capacities and archive closed November cargo records before Dec 15.', 'Aarav Mehta', FALSE),
         ('maintenance', 'Upcoming Inspection: HR-26-FR-7721', 'BharatBenz 4228R at Delhi NCR North Freight Terminal is due for quarterly preventive inspection on 2026-12-18.', 'System Scheduler', TRUE)`
      );

      await client.query(
        `INSERT INTO audit_logs (user_id, performed_by, role_name, action, entity_type, entity_id, description) VALUES
         ($1, 'Aarav Mehta', 'Administrator', 'SYSTEM_INIT', 'Database', 'SLMS_DB', 'Initialized PostgreSQL 18 schema and reference commercial seed data.')`,
        [adminId]
      );
    }
  });

  console.log('Database initialization completed successfully!');
}

initDatabase()
  .catch((err) => {
    console.error('Database initialization failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end().catch(() => {});
    process.exit(process.exitCode || 0);
  });

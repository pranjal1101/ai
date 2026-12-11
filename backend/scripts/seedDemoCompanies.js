import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Company from '../models/Company.js';
import { DEMO_COMPANIES } from '../config/demoCompanies.js';

/**
 * Repeatable idempotent seeding of fictional demonstration companies for activity tracking.
 * Inserts missing demo companies without overwriting existing company scores or edits.
 */
export async function seedDemoCompanies() {
  const results = [];

  for (const spec of DEMO_COMPANIES) {
    const { demoKey, ...companyFields } = spec;
    let company = await Company.findOne({ name: companyFields.name });
    let created = false;

    if (!company) {
      company = await Company.create(companyFields);
      created = true;
    }

    results.push({
      demoKey,
      companyId: String(company._id),
      name: company.name,
      created,
    });
  }

  return results;
}

const currentFilePath = fileURLToPath(import.meta.url);
const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';

if (invokedPath === currentFilePath) {
  await import('dotenv/config');
  const { connectDB, disconnectDB } = await import('../config/db.js');

  if (process.env.NODE_ENV === 'production') {
    console.error(
      'Refusing to seed demonstration companies when NODE_ENV is set to production.'
    );
    process.exit(1);
  }

  try {
    await connectDB();
    const seeded = await seedDemoCompanies();
    const createdCount = seeded.filter((item) => item.created).length;
    console.log(
      `Demo companies ready (${seeded.length} total, ${createdCount} newly created).`
    );
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error(`Demo company seeding failed: ${error.message}`);
    await disconnectDB();
    process.exit(1);
  }
}

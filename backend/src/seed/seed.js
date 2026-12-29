/**
 * Seeds demo accounts, a sample website and the Knowledge Center.
 *
 *   npm run seed         -> adds missing demo data, never deletes anything
 *   npm run seed:reset   -> wipes ALL collections first (asks for no confirmation; dev only)
 */
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Alert, KnowledgeItem, ScanResult, User, Website } from '../models/index.js';
import { syncKnowledgeBase } from '../services/knowledge.service.js';

export const DEMO_ACCOUNTS = [
  { name: 'Demo Admin', email: 'admin@secureweb.local', password: 'Admin@12345', role: 'admin' },
  { name: 'Demo Analyst', email: 'user@secureweb.local', password: 'User@12345', role: 'user' },
];

const run = async () => {
  const reset = process.argv.includes('--reset');
  if (reset && env.isProduction) {
    logger.fatal('Refusing to reset the database in production');
    process.exit(1);
  }

  await connectDatabase();

  if (reset) {
    await Promise.all([User, Website, ScanResult, Alert, KnowledgeItem].map((m) => m.deleteMany({})));
    logger.warn('All collections cleared');
  }

  await syncKnowledgeBase();

  for (const account of DEMO_ACCOUNTS) {
    if (!(await User.exists({ email: account.email }))) {
      await User.create(account);
      logger.info({ email: account.email }, 'Demo account created');
    }
  }

  const analyst = await User.findOne({ email: DEMO_ACCOUNTS[1].email });
  const samples = [
    { websiteName: 'Example Domain', websiteURL: 'https://example.com', description: 'IANA reserved example domain', scanInterval: 'weekly' },
    { websiteName: 'Mozilla Observatory', websiteURL: 'https://observatory.mozilla.org', description: 'Well-hardened reference site', scanInterval: 'weekly' },
  ];
  for (const site of samples) {
    await Website.updateOne({ userId: analyst._id, websiteURL: site.websiteURL }, { $setOnInsert: { ...site, userId: analyst._id } }, { upsert: true });
  }

  logger.info('Seeding complete. Run a scan from the UI to populate results.');
  await disconnectDatabase();
};

run().catch(async (err) => {
  logger.fatal({ err }, 'Seeding failed');
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});

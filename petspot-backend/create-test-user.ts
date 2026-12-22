import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

dotenv.config();

const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: 54321,
  username: process.env.DATABASE_USER || 'petspot',
  password: process.env.DATABASE_PASSWORD || 'petspot_dev',
  database: process.env.DATABASE_NAME || 'petspot',
});

async function run() {
  await AppDataSource.initialize();
  console.log('Database connected.');

  const email = 'test@petspot.app';
  const password = 'Password123!';
  const hash = await bcrypt.hash(password, 12);

  await AppDataSource.query(`
    INSERT INTO profiles (email, password_hash, display_name, account_type, is_verified)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (email) DO NOTHING
  `, [email, hash, 'Test User', 'pet_owner', true]);

  console.log(`Test user created: ${email} / ${password}`);
  process.exit(0);
}

run().catch(console.error);

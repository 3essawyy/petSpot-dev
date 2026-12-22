import { DataSource, DataSourceOptions } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  ...(process.env.DATABASE_URL
    ? { url: process.env.DATABASE_URL }
    : {
        host: process.env.DATABASE_HOST || '127.0.0.1',
        port: parseInt(process.env.DATABASE_PORT || '54321'),
        username: process.env.DATABASE_USER || 'petspot',
        password: process.env.DATABASE_PASSWORD || 'petspot_dev',
        database: process.env.DATABASE_NAME || 'petspot',
      }),
  // Entities loaded from compiled output (used at runtime)
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  // Migrations loaded from compiled output (used at runtime)
  migrations: [__dirname + '/../migrations/*{.ts,.js}'],
  // NEVER true — always use explicit migrations
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
};

console.log('Using DataSource options:', { ...dataSourceOptions, password: '***' });

// Default export used by TypeORM CLI: typeorm migration:run -d src/config/database.ts
export default new DataSource(dataSourceOptions);

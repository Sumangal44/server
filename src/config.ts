import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_FILE: z.string().default('./data/app.db'),
  DB_TYPE: z.enum(['sqlite', 'mysql']).default('sqlite'),
  MYSQL_HOST: z.string().default('localhost'),
  MYSQL_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  MYSQL_USER: z.string().default('root'),
  MYSQL_PASSWORD: z.string().default(''),
  MYSQL_DATABASE: z.string().default('app'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('*'),
});

const parsed = envSchema.parse(process.env);

export const config = {
  nodeEnv: parsed.NODE_ENV,
  port: parsed.PORT,
  databaseFile: parsed.DATABASE_FILE,
  dbType: parsed.DB_TYPE,
  mysqlHost: parsed.MYSQL_HOST,
  mysqlPort: parsed.MYSQL_PORT,
  mysqlUser: parsed.MYSQL_USER,
  mysqlPassword: parsed.MYSQL_PASSWORD,
  mysqlDatabase: parsed.MYSQL_DATABASE,
  mysqlUrl: `mysql://${encodeURIComponent(parsed.MYSQL_USER)}:${encodeURIComponent(
    parsed.MYSQL_PASSWORD,
  )}@${parsed.MYSQL_HOST}:${parsed.MYSQL_PORT}/${parsed.MYSQL_DATABASE}`,
  jwtSecret: parsed.JWT_SECRET,
  jwtExpiresIn: parsed.JWT_EXPIRES_IN,
  corsOrigin: parsed.CORS_ORIGIN,
};

export type Config = typeof config;

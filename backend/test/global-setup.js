const { config } = require('dotenv');
const { resolve } = require('path');
const { Client } = require('pg');

module.exports = async () => {
  config({ path: resolve(__dirname, '..', '.env'), quiet: true });

  const client = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: 'postgres',
  });

  await client.connect();
  await client.query('DROP DATABASE IF EXISTS "digitalsystem_test" WITH (FORCE)');
  await client.query('CREATE DATABASE "digitalsystem_test"');
  await client.end();
};

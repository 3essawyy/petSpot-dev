// Automatically loaded before every Jest test run.
// Forces all tests to use the local Docker services defined in .env.test
// instead of the production Neon/Upstash cloud services.
require('dotenv').config({ path: require('path').resolve(__dirname, '.env.test') });

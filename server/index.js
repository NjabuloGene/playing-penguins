require('dotenv').config();
const { Pool } = require('pg');
const { createApp } = require('./app');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const app = createApp({
  pool,
  jwtSecret: process.env.JWT_SECRET,
  geminiApiKey: process.env.GEMINI_API_KEY
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Tumblewing Primary School server running on port ${PORT}`));

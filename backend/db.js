const mysql = require('mysql2');
require('dotenv').config();
console.log('DB target:', JSON.stringify(process.env.DB_HOST), JSON.stringify(process.env.DB_PORT));
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  ssl:{rejectUnauthorized: false }
});

module.exports = pool.promise();
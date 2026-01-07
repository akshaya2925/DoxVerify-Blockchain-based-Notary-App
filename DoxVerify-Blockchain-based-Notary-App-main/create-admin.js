/**
 * Create admin user in the database
 */

const sqlite3 = require('sqlite3').verbose();
const bcryptjs = require('bcryptjs');
const path = require('path');

const dbPath = path.join(__dirname, 'notary.db');
const db = new sqlite3.Database(dbPath);

// Hash the password
const password = 'admin@123';
const hashedPassword = bcryptjs.hashSync(password, 10);

// Insert admin user
const query = `
  INSERT OR REPLACE INTO users (username, email, password_hash, role, is_active)
  VALUES (?, ?, ?, ?, ?)
`;

db.run(query, ['admin', 'admin@notary.com', hashedPassword, 'admin', 1], function(err) {
  if (err) {
    console.error('Error creating admin user:', err);
  } else {
    console.log('✅ Admin user created successfully!');
    console.log('Username: admin');
    console.log('Password: admin@123');
  }
  
  db.close();
});

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'notary.db');
const db = new sqlite3.Database(dbPath);

console.log('\n📋 Listing users in database:\n');

db.all("SELECT id, username, email, role, is_active, wallet_address, created_at FROM users", (err, rows) => {
  if (err) {
    console.error('Error querying users:', err);
    db.close();
    process.exit(1);
  }

  if (!rows || rows.length === 0) {
    console.log('No users found');
  } else {
    rows.forEach((r) => {
      console.log(`- id=${r.id} | username=${r.username} | email=${r.email} | role=${r.role} | active=${r.is_active} | wallet=${r.wallet_address} | created=${r.created_at}`);
    });
  }

  db.close();
  console.log('\n✅ Done');
});

/**
 * Check database schema and debug upload issues
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'notary.db');
const db = new sqlite3.Database(dbPath);

console.log('\n📋 Checking database tables...\n');

// Check users table
db.all("PRAGMA table_info(users)", (err, rows) => {
    if (err) console.error('Users table error:', err);
    else {
        console.log('✅ Users table columns:');
        rows.forEach(r => console.log(`   - ${r.name} (${r.type})`));
    }
});

// Check documents table
db.all("PRAGMA table_info(documents)", (err, rows) => {
    if (err) console.error('Documents table error:', err);
    else {
        console.log('\n✅ Documents table columns:');
        rows.forEach(r => console.log(`   - ${r.name} (${r.type})`));
    }
});

// Count documents
db.all("SELECT COUNT(*) as count FROM documents", (err, rows) => {
    if (err) console.error('Count error:', err);
    else {
        console.log(`\n📊 Total documents in DB: ${rows[0].count}`);
    }
});

// Count users
db.all("SELECT COUNT(*) as count FROM users", (err, rows) => {
    if (err) console.error('Count error:', err);
    else {
        console.log(`📊 Total users in DB: ${rows[0].count}`);
        
        setTimeout(() => {
            db.close();
            console.log('\n✅ Database check complete\n');
        }, 1000);
    }
});

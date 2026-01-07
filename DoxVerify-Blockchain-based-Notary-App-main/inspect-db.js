/**
 * Quick database inspection tool
 */

const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./notary.db');

console.log('\n=== DATABASE INSPECTION ===\n');

// Check users
db.all('SELECT * FROM users LIMIT 5', (err, rows) => {
    if (err) {
        console.error('Users error:', err);
    } else {
        console.log('USERS:');
        console.log(rows);
    }

    // Check documents
    db.all('SELECT * FROM documents LIMIT 5', (err, rows) => {
        if (err) {
            console.error('Documents error:', err);
        } else {
            console.log('\nDOCUMENTS:');
            console.log(rows);
        }

        // Check notarization_requests
        db.all('SELECT * FROM notarization_requests', (err, rows) => {
            if (err) {
                console.error('Notarization requests error:', err);
            } else {
                console.log('\nNOTARIZATION REQUESTS:');
                console.log(rows);
            }

            db.close();
            process.exit(0);
        });
    });
});

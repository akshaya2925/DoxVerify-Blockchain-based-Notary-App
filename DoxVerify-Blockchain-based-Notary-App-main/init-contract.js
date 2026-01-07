/**
 * Quick Contract Initialization Helper
 * Run this after starting the backend to initialize the contract
 * 
 * Note: Contract address and admin account are now persisted to the database,
 * so you only need to run this once. On backend restart, the contract will
 * automatically load from the database.
 */

const http = require('http');
const sqlite3 = require('sqlite3').verbose();

// Use the latest deployed contract addresses
// Get these from the npm run deploy-contract output
const CONTRACT_ADDR = '0xe78A0F7E598Cc8b0Bb87894B0F60dD2a88d6a8Ab'; // Your contract address
const ADMIN_ADDR = '0x90F8bf6A479f320ead074411a4B0e7944Ea8c9C1';    // Your admin address

const data = JSON.stringify({
    contractAddr: CONTRACT_ADDR,
    adminAddr: ADMIN_ADDR
});

const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/init-contract',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
    }
};

const req = http.request(options, (res) => {
    let responseData = '';
    res.on('data', (chunk) => {
        responseData += chunk;
    });
    
    res.on('end', () => {
        if (res.statusCode === 200) {
            console.log('\n✅ CONTRACT INITIALIZED SUCCESSFULLY!\n');
            console.log('Response:', responseData);
            
            // Verify persistence in database
            setTimeout(() => {
                verifyDatabasePersistence();
            }, 500);
        } else {
            console.log('\n❌ Initialization failed\n');
            console.log('Response:', responseData);
        }
    });
});

req.on('error', (e) => {
    console.error(`❌ Error: ${e.message}`);
    console.log('\nMake sure:');
    console.log('1. Backend server is running on localhost:5000');
    console.log('2. Contract addresses are correct');
});

console.log('Initializing contract...');
console.log(`Contract: ${CONTRACT_ADDR}`);
console.log(`Admin: ${ADMIN_ADDR}\n`);

req.write(data);
req.end();

/**
 * Verify that contract config was persisted to database
 */
function verifyDatabasePersistence() {
    const db = new sqlite3.Database('./notary.db', (err) => {
        if (err) {
            console.error('Cannot connect to database for verification');
            return;
        }

        db.get('SELECT value FROM config WHERE key = "contract_address"', (err, row) => {
            if (row) {
                console.log('✅ Contract address persisted in DB:', row.value);
            } else {
                console.log('⚠️ Contract address not found in DB');
            }
        });

        db.get('SELECT value FROM config WHERE key = "admin_account"', (err, row) => {
            if (row) {
                console.log('✅ Admin account persisted in DB:', row.value);
                console.log('\n📝 Contract will automatically load on backend restart!');
            } else {
                console.log('⚠️ Admin account not found in DB');
            }
            
            db.close();
        });
    });
}


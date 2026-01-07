/**
 * Check if admin account is properly registered in the smart contract
 */

const Web3 = require('web3');
const fs = require('fs');
const path = require('path');

const GANACHE_URL = 'http://127.0.0.1:7545';
const CONTRACT_ADDR = '0xe78A0F7E598Cc8b0Bb87894B0F60dD2a88d6a8Ab';
const ADMIN_ADDR = '0x90F8bf6A479f320ead074411a4B0e7944Ea8c9C1';

const web3 = new Web3(GANACHE_URL);

// Load contract ABI
const contractPath = path.join(__dirname, 'artifacts', 'contracts', 'Notary.sol', 'Notary.json');
const contractAbi = JSON.parse(fs.readFileSync(contractPath, 'utf8')).abi;

const contract = new web3.eth.Contract(contractAbi, CONTRACT_ADDR);

async function checkAdmin() {
    try {
        console.log(`\nChecking admin account registration...`);
        console.log(`Contract: ${CONTRACT_ADDR}`);
        console.log(`Admin: ${ADMIN_ADDR}\n`);

        // Check if admin is registered
        const user = await contract.methods.users(ADMIN_ADDR).call();
        
        console.log(`User data:`, user);
        console.log(`Is Active: ${user.isActive}`);
        console.log(`Role: ${user.role === '0' ? 'User' : 'Admin'}`);
        console.log(`Username: ${user.username}`);
        
        if (user.isActive) {
            console.log(`\n✅ Admin IS registered and active!`);
        } else {
            console.log(`\n❌ Admin is NOT registered or inactive!`);
        }

        // Check accounts available
        const accounts = await web3.eth.getAccounts();
        console.log(`\nAvailable accounts: ${accounts.length}`);
        accounts.forEach((acc, idx) => {
            console.log(`  [${idx}] ${acc}${acc === ADMIN_ADDR ? ' (ADMIN)' : ''}`);
        });

    } catch (error) {
        console.error('Error:', error.message);
    }

    process.exit(0);
}

checkAdmin();

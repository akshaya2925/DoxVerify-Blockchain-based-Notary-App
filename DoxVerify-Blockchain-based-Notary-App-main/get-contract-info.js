/**
 * Fetch contract and admin addresses
 */

const http = require('http');

const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/contract-info',
  method: 'GET',
  headers: {
    'Content-Type': 'application/json'
  }
};

const req = http.request(options, (res) => {
  let data = '';
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      console.log('\n📋 Contract Information:');
      console.log('━'.repeat(50));
      console.log(`Contract Address: ${json.contractAddress}`);
      console.log(`Admin Address: ${json.adminAccount}`);
      console.log('━'.repeat(50) + '\n');
    } catch (e) {
      console.log('Contract not yet initialized. Response:', data);
    }
  });
});

req.on('error', (e) => {
  console.error(`Error: ${e.message}`);
});

req.end();

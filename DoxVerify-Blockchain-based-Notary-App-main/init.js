/**
 * Quick initialization script to set up the contract
 */

const http = require('http');

const data = JSON.stringify({
  contractAddr: '0xCfEB869F69431e42cdB54A4F4f105C19C080A601',
  adminAddr: '0x90F8bf6A479f320ead074411a4B0e7944Ea8c9C1'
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
  console.log(`STATUS: ${res.statusCode}`);
  
  let responseData = '';
  res.on('data', (chunk) => {
    responseData += chunk;
  });
  
  res.on('end', () => {
    console.log('RESPONSE:', responseData);
    if (res.statusCode === 200) {
      console.log('\n✅ Contract initialized successfully!');
    } else {
      console.log('\n❌ Failed to initialize contract');
    }
  });
});

req.on('error', (e) => {
  console.error(`Problem with request: ${e.message}`);
});

req.write(data);
req.end();

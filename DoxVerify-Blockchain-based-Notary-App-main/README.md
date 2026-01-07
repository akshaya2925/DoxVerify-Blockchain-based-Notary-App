# Blockchain Notary System - Complete Setup Guide

A secure, hybrid blockchain-based document notary system featuring 2FA authentication, immutable document verification, and Ethereum smart contracts on Ganache.

## Features

- **Secure Authentication**: Username/Password + Mandatory 2FA (OTP)
- **Document Hashing**: SHA-256 → RIPEMD-160 double hashing
- **Blockchain Integration**: Ethereum smart contracts on Ganache (local)
- **User Roles**: Regular users and admins with distinct permissions
- **Document Notarization**: Admins can notarize and verify documents
- **SQLite Database**: User persistence and document tracking
- **RESTful API**: Full-featured Express.js backend
- **Responsive Frontend**: React with Material UI styling

---

## System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Frontend (React)                       │
│              (App.jsx + App.css)                         │
│         - User/Admin Dashboard                          │
│         - Document Upload & Verification               │
│         - 2FA Login Flow                                │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTP/REST
┌──────────────────────▼──────────────────────────────────┐
│              Backend (Express.js)                        │
│                 (server.js)                             │
│         - SQLite Database (notary.db)                   │
│         - JWT Authentication                            │
│         - File Hashing (SHA-256 + RIPEMD-160)           │
│         - Web3.js Integration                           │
└──────────────────────┬──────────────────────────────────┘
                       │ Web3 RPC
┌──────────────────────▼──────────────────────────────────┐
│         Blockchain Layer (Ganache)                       │
│              Ethereum Network (Local)                    │
│         Smart Contract: Notary.sol                       │
│         - Document Registration                         │
│         - Notarization Status                           │
│         - Admin Role Management                         │
└─────────────────────────────────────────────────────────┘
```

---

## Prerequisites

- **Node.js** v14+ ([Download](https://nodejs.org/))
- **Ganache CLI** or **Ganache GUI** ([Download](https://trufflesuite.com/ganache/))
- **Git** (optional, for cloning)
- A code editor (VS Code recommended)

---

## Complete Setup Instructions

### Step 1: Install Node.js Dependencies

```bash
# Navigate to the project directory
cd "C:\Users\Ashwin D\OneDrive\Desktop\project"

# Install all dependencies
npm install

# Verify installation
npm list --depth=0
```

**Expected dependencies:**
- express, cors, sqlite3, bcryptjs, jsonwebtoken
- web3, multer, helmet, express-rate-limit
- react, react-dom, ethers

---

### Step 2: Start Ganache (Local Ethereum Network)

#### Option A: Using Ganache CLI
```bash
# Install Ganache CLI globally (if not already installed)
npm install -g ganache-cli

# Start Ganache on port 7545 with deterministic accounts
ganache-cli --host 127.0.0.1 --port 7545 --deterministic
```

#### Option B: Using Ganache GUI
1. Download and install Ganache GUI
2. Open the application
3. Click "Create Workspace"
4. Set the RPC Server to `http://127.0.0.1:7545`
5. Start the workspace

**Ganache Console Output Should Show:**
```
Available Accounts
(0) 0x627306090abab3a6e1400e9345bc60c78a8bef57 (100 ETH)
(1) 0xf17f52151ebef6c7334fad080c5704d77216b732 (100 ETH)
... (more accounts)

Listening on 127.0.0.1:7545
```

---

### Step 3: Compile and Deploy Smart Contract

#### 3A: Compile Notary.sol

```bash
# Install Hardhat (if not already installed)
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox

# Initialize Hardhat (choose "Create an empty hardhat.config.js")
npx hardhat

# Create hardhat.config.js with Ganache configuration
```

**hardhat.config.js content:**
```javascript
require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: "0.8.19",
  networks: {
    localhost: {
      url: "http://127.0.0.1:7545",
      accounts: [
        "0x0000000000000000000000000000000000000000000000000000000000000000" // Will be auto-populated by Ganache
      ]
    }
  }
};
```

#### 3B: Create Deployment Script

Create `scripts/deploy.js`:

```javascript
const hre = require("hardhat");

async function main() {
  const Notary = await hre.ethers.getContractFactory("Notary");
  const notary = await Notary.deploy();
  await notary.deployed();
  
  console.log("Notary contract deployed to:", notary.address);
  console.log("Deployed by:", await hre.ethers.provider.getSigner().getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

#### 3C: Deploy the Contract

```bash
# Deploy to local Ganache network
npx hardhat run scripts/deploy.js --network localhost

# Expected output:
# Notary contract deployed to: 0x[CONTRACT_ADDRESS]
# Deployed by: 0x[DEPLOYER_ADDRESS]
```

**Copy the contract address and deployer address - you'll need them next!**

---

### Step 4: Initialize Backend Server

```bash
# Terminal Window 1: Start the Express.js server
cd "C:\Users\Ashwin D\OneDrive\Desktop\project"
npm start

# Expected output:
# ╔════════════════════════════════════════════════════════════╗
# ║  Blockchain Notary System - Backend Server                 ║
# ║  Running on: http://localhost:5000                         ║
# ║  Ganache Network: http://127.0.0.1:7545                    ║
# ╚════════════════════════════════════════════════════════════╝
```

---

### Step 5: Initialize the Smart Contract in the Backend

Open a new terminal and initialize the contract:

```bash
# Initialize contract with deployed address
curl -X POST http://localhost:5000/api/init-contract \
  -H "Content-Type: application/json" \
  -d '{
    "contractAddr": "0x[YOUR_CONTRACT_ADDRESS]",
    "adminAddr": "0x[YOUR_DEPLOYER_ADDRESS]"
  }'

# Expected response:
# {"success":true,"message":"Contract initialized successfully","contractAddress":"0x...","adminAccount":"0x..."}
```

---

### Step 6: Create Admin User (Database Setup)

The backend will automatically create `notary.db`. You can add the default admin user via registration:

```bash
# Register as admin (use one of the Ganache accounts as wallet address)
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "email": "admin@notary.com",
    "password": "admin@123",
    "wallet_address": "0x627306090abab3a6e1400e9345bc60c78a8bef57"
  }'

# Expected response:
# {"success":true,"message":"User registered successfully. Please login."}
```

---

### Step 7: Start the React Frontend

```bash
# Terminal Window 2: Start React development server
cd "C:\Users\Ashwin D\OneDrive\Desktop\project"
npm run frontend

# Expected output:
# Compiled successfully!
# You can now view the app in your browser at:
# http://localhost:3000
```

---

## Complete Setup Checklist

- [ ] Node.js installed and verified
- [ ] All npm packages installed (`npm install`)
- [ ] Ganache running on `http://127.0.0.1:7545`
- [ ] Smart contract compiled and deployed
- [ ] Backend server running on port 5000
- [ ] Contract initialized via `/api/init-contract` endpoint
- [ ] Admin user created
- [ ] React frontend running on port 3000

---

## Default Test Credentials

**Admin Account:**
- Username: `admin`
- Email: `admin@notary.com`
- Password: `admin@123`
- Role: Admin

**Test User Account (to create):**
- Username: `testuser`
- Email: `testuser@notary.com`
- Password: `testuser@123`
- Wallet: Use any Ganache account (e.g., `0xf17f52151ebef6c7334fad080c5704d77216b732`)

---

## API Endpoints Reference

### Authentication
- **POST** `/api/auth/register` - Register new user
- **POST** `/api/auth/login` - Login (returns OTP requirement)
- **POST** `/api/auth/verify-otp` - Verify 2FA OTP and get JWT token

### Documents
- **POST** `/api/documents/upload` - Upload file (hashed automatically)
- **GET** `/api/documents/my-documents` - Get user's documents
- **POST** `/api/documents/verify` - Verify document on blockchain

### Admin Only
- **POST** `/api/admin/notarize` - Notarize a document
- **GET** `/api/admin/all-documents` - View all documents
- **POST** `/api/admin/promote-user` - Promote user to admin
- **GET** `/api/admin/stats` - Get system statistics

### System
- **GET** `/api/health` - Server health check
- **GET** `/api/contract-status` - Check contract initialization
- **POST** `/api/init-contract` - Initialize contract

---

## File Structure

```
project/
├── server.js                 # Express backend
├── App.jsx                   # React frontend component
├── App.css                   # Frontend styling
├── Notary.sol                # Smart contract
├── hardhat.config.js         # Hardhat configuration
├── package.json              # Dependencies
├── notary.db                 # SQLite database (auto-created)
└── scripts/
    └── deploy.js             # Contract deployment script
```

---

## Database Schema

### users table
```sql
CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'user',
    wallet_address TEXT,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### otp_sessions table
```sql
CREATE TABLE otp_sessions (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL,
    otp_code TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    is_verified BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### documents table
```sql
CREATE TABLE documents (
    id INTEGER PRIMARY KEY,
    document_hash TEXT UNIQUE NOT NULL,
    ripemd_hash TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    ipfs_cid TEXT NOT NULL,
    is_notarized BOOLEAN DEFAULT 0,
    notarized_by TEXT,
    tx_hash TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

## Hashing Algorithm Details

The system implements a dual-layer hashing mechanism:

1. **SHA-256**: File → 64-character hex string
2. **RIPEMD-160**: SHA-256 result → 40-character hex string

```
File Buffer
    ↓
[SHA-256 Hash] → 64 chars
    ↓
[RIPEMD-160 Hash] → 40 chars (Final Document Hash)
    ↓
Blockchain Storage
```

---

## 2FA Flow

1. User enters username/password
2. Server generates random 6-digit OTP
3. OTP printed to console (simulated email in demo)
4. User enters OTP on frontend
5. Server validates and issues JWT token
6. Token used for all subsequent API calls

---

## Troubleshooting

### Ganache Connection Issues
```bash
# Check if Ganache is running
netstat -an | find "7545"

# Restart Ganache and try again
```

### Database Locked Error
```bash
# Remove old database and restart
del notary.db
npm start
```

### Contract Not Initializing
```bash
# Verify contract address format (must be valid 0x address)
# Check Ganache console for deployment confirmation
# Re-run deployment script
npx hardhat run scripts/deploy.js --network localhost
```

### OTP Not Showing
```bash
# Check server console output during login
# Look for [2FA OTP] marker with 6-digit code
```

---

## Security Notes

⚠️ **For Production Use:**
- Change JWT_SECRET in `server.js`
- Use actual email service for OTP delivery
- Implement rate limiting
- Add HTTPS
- Use environment variables for sensitive data
- Implement proper password hashing (already done with bcryptjs)
- Add database encryption
- Use web3 providers like Infura instead of local node

---

## Support & Testing

### Test 2FA OTP Login
1. Go to `http://localhost:3000`
2. Click Register
3. Create test account
4. Login with credentials
5. **Check server console** for OTP code
6. Enter OTP on frontend

### Test Document Upload
1. Login as user
2. Upload any file (PDF, TXT, etc.)
3. File hashed with SHA-256 + RIPEMD-160
4. Document stored on blockchain

### Test Admin Notarization
1. Login as admin
2. View "All Documents" in Admin Panel
3. Click "Notarize" on pending documents
4. Transaction sent to blockchain

---

## Smart Contract Functions

```solidity
// User Management
registerUser(string _username, uint8 _role)
addAdmin(address _newAdminAddress)
isAdmin(address _address)

// Document Management
uploadDocument(bytes32 _documentHash, string _ipfsCID)
notarizeDocument(bytes32 _documentHash)
verifyDocument(bytes32 _documentHash)

// Information Retrieval
getDocumentDetails(bytes32 _documentHash)
getUserDocuments(address _userAddress)
getContractStats()
```

---

## Performance Metrics

- **Document Upload**: ~1-2 seconds (including hashing)
- **Blockchain Confirmation**: ~1-3 seconds (Ganache instant mine)
- **OTP Validity**: 5 minutes
- **JWT Token Validity**: 24 hours
- **Database Queries**: < 100ms

---

## License

MIT License - Feel free to use and modify for your projects.

---

## Contact & Support

For issues or questions, review the code comments and console logs:
- Backend logs: `[AUTH]`, `[HASH]`, `[BLOCKCHAIN]`, `[ADMIN]`
- Database: `notary.db` (SQLite)
- Blockchain: Ganache console output

**Version**: 1.0.0
**Last Updated**: November 2025

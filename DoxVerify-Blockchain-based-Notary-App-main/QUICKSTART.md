# Quick Start Guide - Blockchain Notary System

## 🚀 30-Second Setup

### Terminal 1: Start Ganache
```bash
ganache-cli --host 127.0.0.1 --port 7545 --deterministic
```

**Expected Output:**
```
Available Accounts
(0) 0x627306090abab3a6e1400e9345bc60c78a8bef57
...
Listening on 127.0.0.1:7545
```

---

### Terminal 2: Deploy Smart Contract
```bash
cd C:\Users\Ashwin D\OneDrive\Desktop\DoxVerify-final copy\DoxVerify-Blockchain-based-Notary-App

# Compile and deploy contract
npm run deploy-contract

# Copy the Contract Address and Admin Address from output
# You'll need these in the next step
```

**Expected Output:**
```
Contract Address: 0x[YOUR_ADDRESS]
Deployer Address: 0x[YOUR_DEPLOYER]
```

---

### Terminal 3: Start Backend Server
```bash
cd C:\Users\Ashwin D\OneDrive\Desktop\DoxVerify-final copy\DoxVerify-Blockchain-based-Notary-App
npm start
```

**Expected Output:**
```
╔════════════════════════════════════════════════════════════╗
║  Blockchain Notary System - Backend Server                 ║
║  Running on: http://localhost:5000                         ║
```

---

### Initialize Contract in Backend
```bash
# In a new terminal, run this command (replace with your contract details):
curl -X POST http://localhost:5000/api/init-contract \
  -H "Content-Type: application/json" \
  -d '{
    "contractAddr": "0x[PASTE_CONTRACT_ADDRESS]",
    "adminAddr": "0x[PASTE_DEPLOYER_ADDRESS]"
  }'
```

**Expected Response:**
```json
{"success":true,"message":"Contract initialized successfully"}
```

---

### Terminal 4: Start Frontend
```bash
cd C:\Users\Ashwin D\OneDrive\Desktop\DoxVerify-final copy\DoxVerify-Blockchain-based-Notary-App
npm run frontend
```

**Expected Output:**
```
Compiled successfully!
You can now view the app in your browser at:
http://localhost:3000
```

---

## 📝 Test the System

### Step 1: Register Admin Account
1. Open http://localhost:3000
2. Click "Register"
3. Fill in:
   - Username: `admin`
   - Email: `admin@notary.com`
   - Password: `admin@123`
   - Wallet Address: `0x627306090abab3a6e1400e9345bc60c78a8bef57` (first Ganache account)
4. Click Register

### Step 2: Login as Admin
1. Click "Login"
2. Username: `admin`
3. Password: `admin@123`
4. **Check server console for OTP code**
5. Enter OTP and submit

### Step 3: Initialize Contract on Frontend
1. Admin dashboard should show "Initialize Contract" section
2. Paste your Contract Address and Admin Address
3. Click "Initialize Contract"

### Step 4: Upload a Document
1. Create a test file (test.txt with some content)
2. Click "Upload Document"
3. Select your test file
4. Click "Upload & Hash"
5. You should see:
   - Document hash (RIPEMD-160)
   - SHA-256 hash in server console
   - Transaction hash from blockchain

### Step 5: Verify and Notarize
1. View your document in "My Documents"
2. As admin, click "Notarize" button
3. Document status changes to "✓ Notarized"
4. Blockchain transaction is recorded

---

## 🔑 Key Addresses (from Ganache output)

Copy these from your Ganache console:
- **Admin Wallet (Account 0)**: `0x627306090abab3a6e1400e9345bc60c78a8bef57`
- **User Wallet (Account 1)**: `0xf17f52151ebef6c7334fad080c5704d77216b732`

---

## 📊 Verify Everything Works

### Check Backend Health
```bash
curl http://localhost:5000/api/health
# Expected: {"status":"Server is running",...}
```

### Check Contract Status
```bash
curl http://localhost:5000/api/contract-status
# Expected: {"initialized":true,"contractAddress":"0x..."}
```

---

## ⚠️ Common Issues & Fixes

| Issue | Solution |
|-------|----------|
| Port 7545 already in use | Change Ganache port or kill process using that port |
| Contract deploy fails | Make sure Ganache is running, check port number |
| OTP not showing | Check server console output during login, look for `[2FA OTP]` |
| Upload fails | Make sure contract is initialized in the frontend |
| Database locked | Delete `notary.db` and restart server |

---

## 🎯 What's Happening Behind the Scenes

1. **User Registration** → Password hashed with bcryptjs → Stored in SQLite
2. **Login** → Credentials verified → 6-digit OTP generated → Printed to console
3. **OTP Verification** → JWT token issued → Stored in browser localStorage
4. **Document Upload** → File read → SHA-256 hash → RIPEMD-160 hash → Blockchain TX
5. **Notarization** → Admin marks document → Smart contract updated → TX confirmed

---

## 📚 Full Documentation

See `README.md` for complete setup and API documentation.

---

## 🎉 Success Indicators

✅ All 4 terminals running without errors
✅ Frontend loads at http://localhost:3000
✅ Can login with 2FA OTP
✅ Can upload documents
✅ Can notarize as admin
✅ Documents show on blockchain

---

**You're all set! Start with Terminal 1 and follow the steps above.** 🚀

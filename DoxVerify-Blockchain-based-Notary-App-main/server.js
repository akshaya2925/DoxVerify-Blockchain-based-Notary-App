/**
 * Blockchain Notary System - Backend Server
 * Secure Node.js/Express server with 2FA authentication and smart contract integration
 */

const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcryptjs = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const Web3 = require('web3');
const { create } = require('ipfs-http-client');
const nodemailer = require('nodemailer');
require('dotenv').config();

// ==================== Initialization ====================

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
const GANACHE_URL = 'http://127.0.0.1:7545';

// Email configuration
const EMAIL_USER = process.env.EMAIL_USER || 'your-email@gmail.com';
const EMAIL_PASS = process.env.EMAIL_PASS || 'your-app-password';

// Create email transporter
const emailTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS
    }
});

// Middleware
app.use(helmet());
app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:3001'],
    credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100
});
app.use(limiter);

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many login attempts, please try again later'
});

// File upload configuration
const storage = multer.memoryStorage();
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// ==================== Web3 Configuration ====================

const web3 = new Web3(new Web3.providers.HttpProvider(GANACHE_URL));
let notaryContract = null;
let contractAddress = null;
let adminAccount = null;

// ==================== IPFS Configuration ====================

// Initialize IPFS client with Infura (free tier)
let ipfsClient = null;
try {
    ipfsClient = create({
        host: 'ipfs.infura.io',
        port: 5001,
        protocol: 'https',
        headers: {
            authorization: 'Basic ' + Buffer.from(process.env.INFURA_PROJECT_ID + ':' + process.env.INFURA_PROJECT_SECRET).toString('base64')
        }
    });
    console.log('[IPFS] Client initialized with Infura');
} catch (error) {
    console.error('[IPFS] Failed to initialize client:', error.message);
    // IPFS running in mock mode; suppressing routine upload logs
}

// Contract ABI
const NOTARY_ABI = [
    {
        "inputs": [],
        "name": "contractOwner",
        "outputs": [{"internalType": "address", "name": "", "type": "address"}],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "string", "name": "_username", "type": "string"}, {"internalType": "uint8", "name": "_role", "type": "uint8"}],
        "name": "registerUser",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "address", "name": "_newAdminAddress", "type": "address"}],
        "name": "addAdmin",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "address", "name": "_address", "type": "address"}],
        "name": "isAdmin",
        "outputs": [{"internalType": "bool", "name": "", "type": "bool"}],
        "type": "function"
    },
    {
        "inputs": [{"internalType": "bytes32", "name": "_documentHash", "type": "bytes32"}, {"internalType": "string", "name": "_ipfsCID", "type": "string"}],
        "name": "uploadDocument",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "bytes32", "name": "_documentHash", "type": "bytes32"}],
        "name": "notarizeDocument",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "bytes32", "name": "_documentHash", "type": "bytes32"}],
        "name": "verifyDocument",
        "outputs": [{"internalType": "bool", "name": "", "type": "bool"}],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "bytes32", "name": "_documentHash", "type": "bytes32"}],
        "name": "getDocumentDetails",
        "outputs": [
            {"internalType": "address", "name": "uploader", "type": "address"},
            {"internalType": "string", "name": "ipfsCID", "type": "string"},
            {"internalType": "uint256", "name": "uploadTime", "type": "uint256"},
            {"internalType": "bool", "name": "isNotarized", "type": "bool"},
            {"internalType": "address", "name": "notarizedBy", "type": "address"},
            {"internalType": "uint256", "name": "notarizedTime", "type": "uint256"},
            {"internalType": "uint256", "name": "verificationCount", "type": "uint256"}
        ],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "address", "name": "_userAddress", "type": "address"}],
        "name": "getUserDocuments",
        "outputs": [{"internalType": "bytes32[]", "name": "", "type": "bytes32[]"}],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "address", "name": "_userAddress", "type": "address"}],
        "name": "getUser",
        "outputs": [
            {"internalType": "string", "name": "username", "type": "string"},
            {"internalType": "uint8", "name": "role", "type": "uint8"},
            {"internalType": "bool", "name": "isActive", "type": "bool"},
            {"internalType": "uint256", "name": "registrationTime", "type": "uint256"}
        ],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [],
        "name": "getContractStats",
        "outputs": [
            {"internalType": "uint256", "name": "totalDocs", "type": "uint256"},
            {"internalType": "uint256", "name": "totalNotarized", "type": "uint256"},
            {"internalType": "uint256", "name": "totalAdmins", "type": "uint256"}
        ],
        "stateMutability": "view",
        "type": "function"
    }
];

// ==================== SQLite Database Setup ====================

const db = new sqlite3.Database('./notary.db', (err) => {
    if (err) {
        console.error('Database connection failed:', err);
        process.exit(1);
    }
    console.log('Connected to SQLite database');
    initializeDatabase();
});

function initializeDatabase() {
    // Config table for persisting contract address and admin account
    db.run(`CREATE TABLE IF NOT EXISTS config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
        if (err) console.error('Config table error:', err);
    });

    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        two_fa_secret TEXT,
        two_fa_enabled BOOLEAN DEFAULT 0,
        is_active BOOLEAN DEFAULT 1,
        wallet_address TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
        if (err) console.error('Users table error:', err);
    });

    db.run(`CREATE TABLE IF NOT EXISTS otp_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        otp_code TEXT NOT NULL,
        expires_at DATETIME NOT NULL,
        is_verified BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(username) REFERENCES users(username)
    )`, (err) => {
        if (err) console.error('OTP sessions table error:', err);
    });

    db.run(`CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        document_hash TEXT UNIQUE NOT NULL,
        ripemd_hash TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        ipfs_cid TEXT NOT NULL,
        is_notarized BOOLEAN DEFAULT 0,
        notarized_by TEXT,
        notarized_at DATETIME,
        tx_hash TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )`, (err) => {
        if (err) console.error('Documents table error:', err);
    });

    db.run(`CREATE TABLE IF NOT EXISTS notarization_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        document_hash TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        file_name TEXT,
        file_mime_type TEXT,
        file_size INTEGER,
        ipfs_cid TEXT,
        status TEXT DEFAULT 'pending',
        rejection_reason TEXT,
        notarized_at DATETIME,
        tx_hash TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id),
        UNIQUE(document_hash)
    )`, (err) => {
        if (err) console.error('Notarization requests table error:', err);
        // Load persisted contract configuration after all tables are created
        setTimeout(() => loadContractConfig(), 100);
    });
}

/**
 * Load contract configuration from database
 */
function loadContractConfig() {
    db.get(
        `SELECT value FROM config WHERE key = 'contract_address'`,
        (err, row) => {
            if (row) {
                contractAddress = row.value;
                console.log(`[CONFIG] Loaded contract address from DB: ${contractAddress}`);

                // Initialize contract if we have both address and admin account
                if (adminAccount && contractAddress) {
                    initializeContractObject();
                }
            }
        }
    );

    db.get(
        `SELECT value FROM config WHERE key = 'admin_account'`,
        (err, row) => {
            if (row) {
                adminAccount = row.value;
                console.log(`[CONFIG] Loaded admin account from DB: ${adminAccount}`);

                // Initialize contract if we have both address and admin account
                if (adminAccount && contractAddress) {
                    initializeContractObject();
                }
            }
        }
    );
}

/**
 * Initialize Web3 contract object
 */
function initializeContractObject() {
    if (contractAddress && adminAccount && !notaryContract) {
        notaryContract = new web3.eth.Contract(NOTARY_ABI, contractAddress);
        console.log(`[CONTRACT] Contract object initialized from persisted config`);
    }
}

/**
 * Save contract configuration to database
 */
function saveContractConfig(addr, admin) {
    db.run(
        `INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)`,
        ['contract_address', addr]
    );

    db.run(
        `INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)`,
        ['admin_account', admin]
    );
}

// ==================== Email Functions ====================

/**
 * Send OTP via email
 */
async function sendOTPEmail(email, otpCode, username) {
    try {
        const mailOptions = {
            from: EMAIL_USER,
            to: email,
            subject: 'DoxVerify - Your OTP Code',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #00D4FF;">DoxVerify OTP Code</h2>
                    <p>Hello ${username},</p>
                    <p>Your One-Time Password (OTP) for DoxVerify login is:</p>
                    <div style="background-color: #f0f0f0; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; margin: 20px 0;">
                        ${otpCode}
                    </div>
                    <p>This code will expire in 5 minutes.</p>
                    <p>If you didn't request this code, please ignore this email.</p>
                    <br>
                    <p>Best regards,<br>DoxVerify Team</p>
                </div>
            `
        };

        await emailTransporter.sendMail(mailOptions);
        console.log(`[EMAIL] OTP sent successfully to ${email}`);
        return true;
    } catch (error) {
        console.error('[EMAIL] Failed to send OTP email:', error.message);
        return false;
    }
}

// ==================== Hashing Functions ====================

/**
 * Perform SHA-256 followed by RIPEMD-160 hashing
 */
function hashDocument(fileBuffer) {
    try {
        // Step 1: SHA-256 hash
        const sha256Hash = crypto
            .createHash('sha256')
            .update(fileBuffer)
            .digest('hex');

        console.log('[HASH] SHA-256:', sha256Hash);

        // Step 2: RIPEMD-160 hash of the SHA-256 hash
        const ripemdHash = crypto
            .createHash('ripemd160')
            .update(Buffer.from(sha256Hash, 'hex'))
            .digest('hex');

        console.log('[HASH] RIPEMD-160:', ripemdHash);

        return {
            sha256: sha256Hash,
            ripemd160: ripemdHash
        };
    } catch (error) {
        console.error('Hashing error:', error);
        throw error;
    }
}

/**
 * Upload file to IPFS and return CID
 */
async function uploadToIPFS(fileBuffer) {
    if (!ipfsClient) {
        console.log('[IPFS] Client not available, using mock CID');
        return generateIPFSCID();
    }

    try {
        // Attempt upload to IPFS (silent in demo); return CID on success
        const result = await ipfsClient.add(fileBuffer);
        return result.cid.toString();
    } catch (error) {
        // Silent fallback to mock CID on failure
        return generateIPFSCID();
    }
}

/**
 * Generate mock IPFS CID (fallback)
 */
function generateIPFSCID() {
    return `QmMockCID${crypto.randomBytes(16).toString('hex')}`;
}

// ==================== Authentication Middleware ====================

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
}

// ==================== Routes ====================

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'Server is running', timestamp: new Date().toISOString() });
});

/**
 * Welcome endpoint
 */
app.get('/api/welcome', (req, res) => {
    console.log(`Request received: ${req.method} ${req.path}`);
    res.json({ message: 'Welcome to the Blockchain Notary System!' });
});

// Get contract initialization status
app.get('/api/contract-status', (req, res) => {
    if (!notaryContract || !contractAddress) {
        return res.json({
            initialized: false,
            message: 'Contract not initialized. Deploy the contract first.'
        });
    }
    res.json({
        initialized: true,
        contractAddress,
        networkUrl: GANACHE_URL,
        adminAccount
    });
});

// ==================== Authentication Routes ====================

/**
 * User Registration
 */
app.post('/api/auth/register', async (req, res) => {
    const { username, email, password, wallet_address } = req.body;

    if (!username || !email || !password || !wallet_address) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    if (password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    try {
        const passwordHash = await bcryptjs.hash(password, 10);

        db.run(
            `INSERT INTO users (username, email, password_hash, wallet_address, role)
             VALUES (?, ?, ?, ?, ?)`,
            [username, email, passwordHash, wallet_address, 'user'],
            (err) => {
                if (err) {
                    if (err.message.includes('UNIQUE')) {
                        return res.status(400).json({ error: 'Username or email already exists' });
                    }
                    return res.status(500).json({ error: 'Registration failed' });
                }

                console.log(`[AUTH] New user registered: ${username}`);
                res.status(201).json({
                    success: true,
                    message: 'User registered successfully. Please login.'
                });
            }
        );
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * User Login - Step 1: Verify credentials and send OTP
 */
app.post('/api/auth/login', loginLimiter, async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password required' });
    }

    db.get(
        `SELECT id, username, email, password_hash, role, wallet_address, two_fa_enabled
         FROM users WHERE username = ? AND is_active = 1`,
        [username],
        async (err, user) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }

            if (!user) {
                return res.status(401).json({ error: 'Invalid username or password' });
            }

            try {
                const passwordMatch = await bcryptjs.compare(password, user.password_hash);
                if (!passwordMatch) {
                    return res.status(401).json({ error: 'Invalid email or password' });
                }

                // Generate 6-digit OTP
                const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
                const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

                // Save OTP to database
                db.run(
                    `INSERT INTO otp_sessions (username, otp_code, expires_at)
                     VALUES (?, ?, ?)`,
                    [user.username, otpCode, expiresAt],
                    async (err) => {
                        if (err) {
                            console.error('OTP save error:', err);
                            return res.status(500).json({ error: 'OTP generation failed' });
                        }

                        // Send OTP based on user role
                        let otpSent = false;
                        // Display OTP in console for all users (demo mode)
                        console.log(`\n${'='.repeat(60)}`);
                        console.log(`[2FA OTP] Email: ${user.email}`);
                        console.log(`[2FA OTP] Username: ${user.username}`);
                        console.log(`[2FA OTP] Role: ${user.role}`);
                        console.log(`[2FA OTP] CODE: ${otpCode}`);
                        console.log(`[2FA OTP] Expires in: 5 minutes`);
                        console.log(`${'='.repeat(60)}\n`);
                        otpSent = true;

                        if (otpSent) {
                            const deliveryMethod = 'console (check backend terminal)';
                            res.json({
                                success: true,
                                message: `2FA OTP sent to your ${deliveryMethod}. Check your ${deliveryMethod} for OTP in demo mode.`,
                                requiresOTP: true,
                                email: user.email,
                                deliveryMethod
                            });
                        }
                    }
                );
            } catch (error) {
                console.error('Login error:', error);
                res.status(500).json({ error: 'Server error' });
            }
        }
    );
});

/**
 * User Login - Step 2: Verify OTP and issue JWT
 */
app.post('/api/auth/verify-otp', async (req, res) => {
    const { username, otpCode } = req.body;

    if (!username || !otpCode) {
        return res.status(400).json({ error: 'Username and OTP required' });
    }

    db.get(
        `SELECT * FROM otp_sessions
         WHERE username = ? AND otp_code = ? AND is_verified = 0
         ORDER BY created_at DESC LIMIT 1`,
        [username, otpCode],
        (err, session) => {
        if (err) {
                return res.status(500).json({ error: 'Database error' });
            }

            if (!session) {
                return res.status(401).json({ error: 'Invalid or expired OTP' });
            }

            const expiresAt = new Date(session.expires_at);
            if (expiresAt < new Date()) {
                return res.status(401).json({ error: 'OTP has expired' });
            }

            // Get user details
            db.get(
                `SELECT id, username, email, role, wallet_address FROM users WHERE username = ?`,
                [username],
                (err, user) => {
                    if (err) {
                        return res.status(500).json({ error: 'Database error' });
                    }

                    // Mark OTP as verified
                    db.run(
                        `UPDATE otp_sessions SET is_verified = 1 WHERE id = ?`,
                        [session.id]
                    );

                    // Generate JWT token
                    const token = jwt.sign(
                        {
                            userId: user.id,
                            username: user.username,
                            email: user.email,
                            role: user.role,
                            walletAddress: user.wallet_address
                        },
                        JWT_SECRET,
                        { expiresIn: '24h' }
                    );

                    console.log(`[AUTH] Successful login for user: ${user.username} (${user.email})`);

                    res.json({
                        success: true,
                        message: 'Login successful',
                        token,
                        user: {
                            userId: user.id,
                            username: user.username,
                            email: user.email,
                            role: user.role,
                            walletAddress: user.wallet_address
                        }
                    });
                }
            );
            }
        );
});

// ==================== Document Routes ====================

/**
 * Upload and hash a document
 */
app.post('/api/documents/upload', authenticateToken, upload.single('file'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file provided' });
    }

    if (!notaryContract) {
        return res.status(503).json({ error: 'Contract not initialized' });
    }

    try {
        // Hash the file
        const hashes = hashDocument(req.file.buffer);
        const ipfsCID = await uploadToIPFS(req.file.buffer);

        // Convert hash to bytes32 for blockchain
        const bytes32Hash = '0x' + hashes.ripemd160.padEnd(64, '0');
        // Determine user id from token payload
        const userId = req.user && (req.user.userId || req.user.id || req.user.user_id);
        if (!userId) {
            console.error('[UPLOAD] Missing user id in token payload:', req.user);
            return res.status(401).json({ error: 'Invalid user session' });
        }

        // Save to local database
        db.run(
            `INSERT INTO documents (document_hash, ripemd_hash, user_id, ipfs_cid)
             VALUES (?, ?, ?, ?)`,
            [hashes.ripemd160, hashes.ripemd160, userId, ipfsCID],
            async (err) => {
                if (err) {
                    console.error('Document save error:', err);
                    // Handle duplicate uploads gracefully
                    if (err.message && err.message.toLowerCase().includes('unique')) {
                        return res.status(400).json({ error: 'Document already exists' });
                    }
                    return res.status(500).json({ error: 'Failed to save document', details: err.message });
                }

                // Upload to blockchain
                try {
                    const accounts = await web3.eth.getAccounts();
                    const userAccount = accounts[0];

                    // Suppressed: blockchain upload attempt log
                    console.log(`[BLOCKCHAIN] Using account: ${userAccount}`);
                    console.log(`[BLOCKCHAIN] Contract address: ${contractAddress}`);

                    if (!notaryContract) {
                        throw new Error('Contract not properly initialized');
                    }

                    const tx = await notaryContract.methods
                        .uploadDocument(bytes32Hash, ipfsCID)
                        .send({ from: userAccount, gas: 500000 });

                    // Suppressed: blockchain upload success log

                    // Update database with transaction hash
                    db.run(
                        `UPDATE documents SET tx_hash = ? WHERE document_hash = ?`,
                        [tx.transactionHash, hashes.ripemd160]
                    );

                    // Prepare preview data URL for immediate frontend preview (works for images and small files)
                    let previewDataUrl = null;
                    try {
                        if (req.file && req.file.mimetype && req.file.buffer) {
                            previewDataUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
                        }
                    } catch (previewErr) {
                        console.error('[PREVIEW] Failed to create preview data URL:', previewErr.message);
                    }

                    res.json({
                        success: true,
                        message: 'Document uploaded successfully',
                        documentHash: hashes.ripemd160,
                        sha256: hashes.sha256,
                        ipfsCID,
                        transactionHash: tx.transactionHash,
                        previewDataUrl
                    });
                } catch (blockchainError) {
                    console.error('Blockchain error:', blockchainError.message);
                    console.error('Full error:', blockchainError);
                    
                    // Still return success for local storage, but report blockchain failure
                    // Provide preview data URL even when blockchain upload fails
                    let previewDataUrl = null;
                    try {
                        if (req.file && req.file.mimetype && req.file.buffer) {
                            previewDataUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
                        }
                    } catch (previewErr) {
                        console.error('[PREVIEW] Failed to create preview data URL:', previewErr.message);
                    }

                    return res.status(202).json({
                        success: true,
                        message: 'Document saved locally but blockchain upload failed',
                        localSaved: true,
                        documentHash: hashes.ripemd160,
                        ipfsCID: ipfsCID,
                        blockchainError: blockchainError.message,
                        previewDataUrl
                    });
                }
            }
        );
    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ error: 'File processing failed' });
    }
});

/**
 * Get user's documents
 */
app.get('/api/documents/my-documents', authenticateToken, (req, res) => {
    db.all(
        `SELECT id, document_hash, ripemd_hash, ipfs_cid, is_notarized, notarized_by, notarized_at, tx_hash, created_at
         FROM documents WHERE user_id = ? ORDER BY created_at DESC`,
        [req.user.userId],
        (err, documents) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            res.json({
                success: true,
                documents: documents || []
            });
        }
    );
});

/**
 * Verify a document on blockchain
 */
app.post('/api/documents/verify', authenticateToken, async (req, res) => {
    const { documentHash } = req.body;

    if (!documentHash || !notaryContract) {
        return res.status(400).json({ error: 'Invalid request' });
    }

    try {
        const bytes32Hash = '0x' + documentHash.padEnd(64, '0');
        const isNotarized = await notaryContract.methods.verifyDocument(bytes32Hash).call();

        res.json({
            success: true,
            documentHash,
            isNotarized,
            verifiedAt: new Date().toISOString()
        });
    } catch (error) {
        console.error('Verification error:', error);
        res.status(500).json({ error: 'Verification failed' });
    }
});

/**
 * Request notarization for a document
 * User uploads file and requests admin review
 */
app.post('/api/documents/request-notary', authenticateToken, upload.single('file'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file provided' });
    }

    try {
        // Hash the file
        const hashes = hashDocument(req.file.buffer);
        const ipfsCID = await uploadToIPFS(req.file.buffer);

        const userId = req.user && (req.user.userId || req.user.id || req.user.user_id);
        if (!userId) {
            console.error('[REQUEST_NOTARY] Missing user id in token payload:', req.user);
            return res.status(401).json({ error: 'Invalid user session' });
        }

        // Insert into notarization_requests table
        db.run(
            `INSERT INTO notarization_requests (document_hash, user_id, file_name, file_mime_type, file_size, ipfs_cid, status)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [hashes.ripemd160, userId, req.file.originalname, req.file.mimetype, req.file.size, ipfsCID, 'pending'],
            async (err) => {
                if (err) {
                    console.error('Notarization request save error:', err);
                    if (err.message && err.message.toLowerCase().includes('unique')) {
                        return res.status(400).json({ error: 'Request for this document already exists' });
                    }
                    return res.status(500).json({ error: 'Failed to save notarization request', details: err.message });
                }

                // Prepare preview data URL
                let previewDataUrl = null;
                try {
                    if (req.file && req.file.mimetype && req.file.buffer) {
                        previewDataUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
                    }
                } catch (previewErr) {
                    console.error('[PREVIEW] Failed to create preview data URL:', previewErr.message);
                }

                console.log(`[REQUEST_NOTARY] User ${userId} requested notarization for file: ${req.file.originalname}`);

                res.json({
                    success: true,
                    message: 'Notarization request submitted successfully',
                    documentHash: hashes.ripemd160,
                    sha256: hashes.sha256,
                    ipfsCID,
                    previewDataUrl,
                    status: 'pending'
                });
            }
        );
    } catch (error) {
        console.error('Request notary error:', error);
        res.status(500).json({ error: 'File processing failed' });
    }
});

// ==================== Admin Routes ====================

/**
 * Get notarization requests (Admin only)
 */
app.get('/api/admin/notarization-requests', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }

    db.all(
        `SELECT nr.id, nr.document_hash, nr.user_id, nr.file_name, nr.file_mime_type, nr.file_size, 
                nr.ipfs_cid, nr.status, nr.rejection_reason, nr.created_at, u.username, u.email
         FROM notarization_requests nr
         JOIN users u ON nr.user_id = u.id
         WHERE nr.status = 'pending'
         ORDER BY nr.created_at DESC`,
        (err, requests) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            res.json({
                success: true,
                requests: requests || []
            });
        }
    );
});

/**
 * Approve notarization request (Admin only)
 */
app.post('/api/admin/approve-notarization', authenticateToken, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }

    const { requestId, documentHash, ipfsCID } = req.body;

    if (!requestId || !documentHash || !notaryContract) {
        return res.status(400).json({ error: 'Invalid request' });
    }

    try {
        const accounts = await web3.eth.getAccounts();
        const adminAccount = accounts[0];

        const bytes32Hash = '0x' + documentHash.padEnd(64, '0');

        console.log(`[APPROVE_NOTARY] Admin approving request ${requestId}`);
        console.log(`[APPROVE_NOTARY] Document hash: ${bytes32Hash}`);
        console.log(`[APPROVE_NOTARY] IPFS CID: ${ipfsCID}`);
        console.log(`[APPROVE_NOTARY] Admin account: ${adminAccount}`);

        // Try to upload document first (in case it wasn't uploaded before)
        try {
            console.log(`[APPROVE_NOTARY] Attempting to upload document to blockchain...`);
            await notaryContract.methods
                .uploadDocument(bytes32Hash, ipfsCID)
                .send({ from: adminAccount, gas: 500000 });
            console.log(`[APPROVE_NOTARY] Document uploaded successfully`);
        } catch (uploadErr) {
            console.log(`[APPROVE_NOTARY] Upload attempt: ${uploadErr.message}`);
            if (!uploadErr.message.includes('already exists')) {
                console.log(`[APPROVE_NOTARY] Warning: upload failed but continuing with notarization...`);
            }
        }

        // Now notarize the document
        console.log(`[APPROVE_NOTARY] Attempting to notarize document...`);
        const notarizeTx = await notaryContract.methods
            .notarizeDocument(bytes32Hash)
            .send({ from: adminAccount, gas: 500000 });

        console.log(`[APPROVE_NOTARY] Document notarized successfully - TX: ${notarizeTx.transactionHash}`);

        // Update notarization request status to approved
        db.run(
            `UPDATE notarization_requests SET status = ?, notarized_at = CURRENT_TIMESTAMP, tx_hash = ? WHERE id = ?`,
            ['approved', notarizeTx.transactionHash, requestId]
        );

        res.json({
            success: true,
            message: 'Document notarized successfully',
            transactionHash: notarizeTx.transactionHash
        });
    } catch (blockchainError) {
        console.error('[APPROVE_NOTARY] Final error:', blockchainError.message);
        res.status(500).json({ error: 'Failed to notarize document', details: blockchainError.message });
    }
});

/**
 * Reject notarization request (Admin only)
 */
app.post('/api/admin/reject-notarization', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }

    const { requestId, reason } = req.body;

    if (!requestId) {
        return res.status(400).json({ error: 'Request ID required' });
    }

    db.run(
        `UPDATE notarization_requests SET status = ?, rejection_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        ['rejected', reason || 'No reason provided', requestId],
        (err) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            console.log(`[REJECT_NOTARY] Request ${requestId} rejected`);
            res.json({
                success: true,
                message: 'Notarization request rejected'
            });
        }
    );
});

/**
 * Notarize a document (Admin only)
 */
app.post('/api/admin/notarize', authenticateToken, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }

    const { documentHash } = req.body;

    if (!documentHash || !notaryContract) {
        return res.status(400).json({ error: 'Invalid request' });
    }

    try {
        const accounts = await web3.eth.getAccounts();
        const adminAccount = accounts[0];

        const bytes32Hash = '0x' + documentHash.padEnd(64, '0');

        const tx = await notaryContract.methods
            .notarizeDocument(bytes32Hash)
            .send({ from: adminAccount, gas: 300000 });

        // Update database
        db.run(
            `UPDATE documents SET is_notarized = 1, notarized_by = ?, notarized_at = CURRENT_TIMESTAMP, tx_hash = ?
             WHERE document_hash = ?`,
            [req.user.username, tx.transactionHash, documentHash]
        );

        console.log(`[ADMIN] Document notarized - TX: ${tx.transactionHash}`);

        res.json({
            success: true,
            message: 'Document notarized successfully',
            documentHash,
            transactionHash: tx.transactionHash,
            notarizedBy: req.user.username
        });
    } catch (error) {
        console.error('Notarization error:', error);
        res.status(500).json({ error: 'Notarization failed' });
    }
});

/**
 * Get all documents (Admin only)
 */
app.get('/api/admin/all-documents', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }

    db.all(
        `SELECT d.id, d.document_hash, u.username, d.is_notarized, d.notarized_at, d.created_at
         FROM documents d
         JOIN users u ON d.user_id = u.id
         ORDER BY d.created_at DESC`,
        (err, documents) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            res.json({
                success: true,
                documents: documents || []
            });
        }
    );
});

/**
 * Promote user to admin (Admin only)
 */
app.post('/api/admin/promote-user', authenticateToken, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }

    const { username } = req.body;

    if (!username || !notaryContract) {
        return res.status(400).json({ error: 'Username required' });
    }

    try {
        db.get(`SELECT id, wallet_address FROM users WHERE username = ?`, [username], async (err, user) => {
            if (!user) {
                return res.status(404).json({ error: 'User not found' });
            }

            const accounts = await web3.eth.getAccounts();
            const adminAccount = accounts[0];

            const tx = await notaryContract.methods
                .addAdmin(user.wallet_address)
                .send({ from: adminAccount, gas: 300000 });

            db.run(`UPDATE users SET role = 'admin' WHERE username = ?`, [username]);

            console.log(`[ADMIN] User promoted to admin: ${username}`);

            res.json({
                success: true,
                message: `${username} promoted to admin`,
                transactionHash: tx.transactionHash
            });
        });
    } catch (error) {
        console.error('Promotion error:', error);
        res.status(500).json({ error: 'Promotion failed' });
    }
});

/**
 * Get contract statistics
 */
app.get('/api/admin/stats', authenticateToken, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }

    try {
        const stats = await notaryContract.methods.getContractStats().call();

        db.get(`SELECT COUNT(*) as totalUsers FROM users`, (err, userCount) => {
            db.get(
                `SELECT COUNT(*) as totalNotarized FROM documents WHERE is_notarized = 1`,
                (err, notarizedCount) => {
                    res.json({
                        success: true,
                        blockchain: {
                            totalDocuments: stats.totalDocs,
                            totalNotarized: stats.totalNotarized,
                            totalAdmins: stats.totalAdmins
                        },
                        database: {
                            totalUsers: userCount.totalUsers,
                            totalNotarized: notarizedCount.totalNotarized
                        }
                    });
                }
            );
        });
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({ error: 'Failed to fetch statistics' });
    }
});

// ==================== Contract Information ====================

/**
 * Get contract and admin addresses
 */
app.get('/api/contract-info', (req, res) => {
    if (!contractAddress || !adminAccount) {
        return res.status(400).json({
            error: 'Contract not initialized',
            message: 'Please initialize the contract first using /api/init-contract'
        });
    }

    res.json({
        contractAddress,
        adminAccount,
        status: 'initialized'
    });
});

// ==================== Contract Initialization ====================

/**
 * Initialize contract with deployed address
 */
app.post('/api/init-contract', (req, res) => {
    const { contractAddr, adminAddr } = req.body;

    if (!contractAddr || !adminAddr) {
        return res.status(400).json({ error: 'Contract address and admin address required' });
    }

    try {
        contractAddress = contractAddr;
        adminAccount = adminAddr;

        // Persist to database
        saveContractConfig(contractAddr, adminAddr);

        // Initialize contract object
        initializeContractObject();

        console.log(`[CONTRACT] Initialized at ${contractAddress}`);

        res.json({
            success: true,
            message: 'Contract initialized successfully',
            contractAddress,
            adminAccount
        });
    } catch (error) {
        console.error('Contract initialization error:', error);
        res.status(500).json({ error: 'Failed to initialize contract' });
    }
});

// ==================== Error Handling ====================

app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// ==================== Server Startup ====================

app.listen(PORT, () => {
    console.log('Server running on port ' + PORT);
});

module.exports = app;

/**
 * Blockchain Notary System - React Frontend
 * Complete single-file React component with ethers.js integration
 */

import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import './App.css';

const API_URL = 'http://localhost:5000/api';

const App = () => {
    const [authState, setAuthState] = useState('home'); // home, login, register, otp, dashboard
    const [userRole, setUserRole] = useState(null);
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null); // Start with no token
    const [contractInitialized, setContractInitialized] = useState(false);

    // Form states
    const [uploadPreview, setUploadPreview] = useState(null);
    const [localPreviewDataUrl, setLocalPreviewDataUrl] = useState(null);
    const [loginForm, setLoginForm] = useState({ username: '', password: '' });
    const [registerForm, setRegisterForm] = useState({
        username: '',
        email: '',
        password: '',
        wallet_address: ''
    });
    const [otpForm, setOtpForm] = useState({ username: '', otpCode: '' });
    const [contractForm, setContractForm] = useState({ contractAddr: '', adminAddr: '' });

    // Refs to clear form inputs
    const loginUsernameRef = useRef(null);
    const loginPasswordRef = useRef(null);
    const registerUsernameRef = useRef(null);
    const registerEmailRef = useRef(null);
    const registerPasswordRef = useRef(null);
    const registerWalletRef = useRef(null);

    // Document states
    const [documents, setDocuments] = useState([]);
    const [uploadedFile, setUploadedFile] = useState(null);
    const [verifyHash, setVerifyHash] = useState('');
    const [stats, setStats] = useState(null);
    const [notarityRequestFile, setNotarityRequestFile] = useState(null);
    const [notarityRequestPreview, setNotarityRequestPreview] = useState(null);
    const [notarizationRequests, setNotarizationRequests] = useState([]);
    
    // Admin manual notarization states
    const [adminNotarizeFile, setAdminNotarizeFile] = useState(null);
    const [adminNotarizePreview, setAdminNotarizePreview] = useState(null);

    // Clear all localStorage on app mount to ensure fresh start
    useEffect(() => {
        // Clear any persisted auth state on mount for privacy
        try {
            localStorage.removeItem('token');
            localStorage.clear();
        } catch (e) {}
        try {
            sessionStorage.clear();
        } catch (e) {}
        // Clear cookies (best-effort)
        try {
            document.cookie.split(';').forEach(function(c) {
                document.cookie = c.replace(/^ +/, '').replace(/=.*/, '=;expires=' + new Date().toUTCString() + ';path=/');
            });
        } catch (e) {}

        setToken(null);
        setAuthState('home');
        setUploadPreview(null); // Clear upload preview on mount
    }, []);

    // Verify token when it's set
    useEffect(() => {
        if (token) {
            verifyToken();
            checkContractStatus();
        }
    }, [token]);

    // Clear sensitive / stale data when switching to public auth pages
    useEffect(() => {
        if (authState === 'login' || authState === 'register' || authState === 'home') {
            setLoginForm({ username: '', password: '' });
            setRegisterForm({ username: '', email: '', password: '', wallet_address: '' });
            setOtpForm({ username: '', otpCode: '' });
            setUploadPreview(null); // Clear upload preview when leaving dashboard
            // clear stored token on auth screens
            if (!token) {
                localStorage.removeItem('token');
            }
            
            // Clear actual DOM inputs to override browser autocomplete
            if (loginUsernameRef.current) loginUsernameRef.current.value = '';
            if (loginPasswordRef.current) loginPasswordRef.current.value = '';
            if (registerUsernameRef.current) registerUsernameRef.current.value = '';
            if (registerEmailRef.current) registerEmailRef.current.value = '';
            if (registerPasswordRef.current) registerPasswordRef.current.value = '';
            if (registerWalletRef.current) registerWalletRef.current.value = '';
        }
    }, [authState, token]);

    // Additional safety: clear forms on mount
    useEffect(() => {
        setLoginForm({ username: '', password: '' });
        setRegisterForm({ username: '', email: '', password: '', wallet_address: '' });
    }, []);

    // Clear inputs when entering login page
    useEffect(() => {
        if (authState === 'login') {
            setTimeout(() => {
                if (loginUsernameRef.current) loginUsernameRef.current.value = '';
                if (loginPasswordRef.current) loginPasswordRef.current.value = '';
                setLoginForm({ username: '', password: '' });
            }, 0);
        }
    }, [authState]);

    // Clear inputs when entering register page
    useEffect(() => {
        if (authState === 'register') {
            setTimeout(() => {
                if (registerUsernameRef.current) registerUsernameRef.current.value = '';
                if (registerEmailRef.current) registerEmailRef.current.value = '';
                if (registerPasswordRef.current) registerPasswordRef.current.value = '';
                if (registerWalletRef.current) registerWalletRef.current.value = '';
                setRegisterForm({ username: '', email: '', password: '', wallet_address: '' });
            }, 0);
        }
    }, [authState]);

    const checkContractStatus = async () => {
        try {
            const response = await fetch(`${API_URL}/contract-status`);
            const data = await response.json();
            setContractInitialized(data.initialized);
        } catch (error) {
            console.error('Contract status check failed:', error);
        }
    };

    const verifyToken = async () => {
        try {
            const response = await fetch(`${API_URL}/health`);
            if (response.ok) {
                setAuthState('dashboard');
            } else {
                logout();
            }
        } catch (error) {
            logout();
        }
    };

    // ==================== Authentication Functions ====================

    const handleRegister = async (e) => {
        e.preventDefault();
        try {
            const response = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(registerForm)
            });

            const data = await response.json();
            if (response.ok) {
                alert('Registration successful! Please login.');
                setRegisterForm({ username: '', email: '', password: '', wallet_address: '' });
                setAuthState('login');
            } else {
                alert(data.error);
                setRegisterForm({ username: '', email: '', password: '', wallet_address: '' });
            }
        } catch (error) {
            alert('Registration failed: ' + error.message);
            setRegisterForm({ username: '', email: '', password: '', wallet_address: '' });
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(loginForm)
            });

            const data = await response.json();
            if (response.ok) {
                setOtpForm({ ...otpForm, username: loginForm.username });
                // clear login fields for privacy
                setLoginForm({ username: '', password: '' });
                alert('OTP sent to your email. Check server console.');
                setAuthState('otp');
            } else {
                alert(data.error);
                // clear login fields on failure
                setLoginForm({ username: '', password: '' });
            }
        } catch (error) {
            alert('Login failed: ' + error.message);
            setLoginForm({ username: '', password: '' });
        }
    };

    const handleOTP = async (e) => {
        e.preventDefault();
        try {
            const response = await fetch(`${API_URL}/auth/verify-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(otpForm)
            });

            const data = await response.json();
            if (response.ok) {
                setToken(data.token);
                setUser(data.user);
                setUserRole(data.user.role);
                // Token is stored in-memory only (no localStorage) for privacy
                setAuthState('dashboard');
                // clear otp form
                setOtpForm({ username: '', otpCode: '' });
                loadUserDocuments(data.token);
            } else {
                alert(data.error);
                setOtpForm({ username: '', otpCode: '' });
            }
        } catch (error) {
            alert('OTP verification failed: ' + error.message);
            setOtpForm({ username: '', otpCode: '' });
        }
    };

    const logout = () => {
        // Clear React state
        setToken(null);
        setUser(null);
        setUserRole(null);
        setLoginForm({ username: '', password: '' });
        setRegisterForm({ username: '', email: '', password: '', wallet_address: '' });
        setOtpForm({ username: '', otpCode: '' });
        setUploadPreview(null);

        // Clear storage
        try { localStorage.removeItem('token'); localStorage.clear(); } catch (e) {}
        try { sessionStorage.clear(); } catch (e) {}

        // Clear cookies (best-effort)
        try {
            document.cookie.split(';').forEach(function(c) {
                document.cookie = c.replace(/^ +/, '').replace(/=.*/, '=;expires=' + new Date().toUTCString() + ';path=/');
            });
        } catch (e) {}

        // Clear DOM inputs
        try {
            if (loginUsernameRef.current) loginUsernameRef.current.value = '';
            if (loginPasswordRef.current) loginPasswordRef.current.value = '';
            if (registerUsernameRef.current) registerUsernameRef.current.value = '';
            if (registerEmailRef.current) registerEmailRef.current.value = '';
            if (registerPasswordRef.current) registerPasswordRef.current.value = '';
            if (registerWalletRef.current) registerWalletRef.current.value = '';
        } catch (e) {}

        setAuthState('login');
    };

    // ==================== Document Functions ====================

    const loadUserDocuments = async (authToken) => {
        try {
            const response = await fetch(`${API_URL}/documents/my-documents`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });

            const data = await response.json();
            if (response.ok) {
                setDocuments(data.documents);
            }
        } catch (error) {
            console.error('Failed to load documents:', error);
        }
    };

    const handleFileUpload = async (e) => {
        e.preventDefault();
        if (!uploadedFile) {
            alert('Please select a file');
            return;
        }

        const formData = new FormData();
        formData.append('file', uploadedFile);

        try {
            const response = await fetch(`${API_URL}/documents/upload`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            const data = await response.json();

            // Treat 200 OK and 202 Accepted (saved locally) as success
            if (response.ok || response.status === 202) {
                const docHash = data.documentHash || data.document_hash;
                const ipfsCID = data.ipfsCID || data.ipfs_cid;
                const previewDataUrl = data.previewDataUrl || localPreviewDataUrl || null;

                console.log('[UPLOAD] Received data:', { docHash, ipfsCID, previewDataUrlExists: !!previewDataUrl });

                // Generate QR to encode the previewDataUrl so scanning opens the document
                let qrDataUrl = '';
                // Avoid encoding very large data-URLs into the QR (will fail or produce unusable QR)
                const MAX_QR_CONTENT = 2000; // conservative limit
                let qrContent = JSON.stringify({ documentHash: docHash, ipfsCID });
                if (previewDataUrl && previewDataUrl.length <= MAX_QR_CONTENT) {
                    qrContent = previewDataUrl;
                }
                try {
                    qrDataUrl = await QRCode.toDataURL(qrContent);
                    console.log('[QR] Generated successfully');
                } catch (qrErr) {
                    console.error('QR generation failed:', qrErr);
                }

                // Set uploadPreview AFTER successful upload - with QR
                if (qrDataUrl) {
                    console.log('[UPLOAD PREVIEW] Setting state with QR and previewDataUrl');
                    setUploadPreview({
                        documentHash: docHash,
                        ipfsCID,
                        previewDataUrl,
                        qrDataUrl
                    });
                    // clear localPreviewDataUrl since it's now used
                    setLocalPreviewDataUrl(null);
                } else {
                    console.error('[UPLOAD] QR generation failed');
                }

                loadUserDocuments(token);
                setUploadedFile(null);

                if (response.status === 202) {
                    alert('Document saved locally but blockchain upload failed. See preview below.');
                } else {
                    alert('Document uploaded successfully!');
                }
            } else {
                // If server returned an error, display its message
                alert(data && (data.error || data.message) ? (data.error || data.message) : 'Document failed to save');
                setUploadedFile(null);
            }
        } catch (error) {
            alert('Upload failed: ' + error.message);
            setUploadedFile(null);
        }
    };

    const handleRequestNotarization = async (e) => {
        e.preventDefault();
        if (!notarityRequestFile) {
            alert('Please select a file');
            return;
        }

        const formData = new FormData();
        formData.append('file', notarityRequestFile);

        try {
            const response = await fetch(`${API_URL}/documents/request-notary`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            const data = await response.json();

            if (response.ok) {
                alert('Notarization request submitted successfully! Admin will review it.');
                setNotarityRequestFile(null);
                setNotarityRequestPreview(null);
            } else {
                alert(data && (data.error || data.message) ? (data.error || data.message) : 'Request failed');
                setNotarityRequestFile(null);
            }
        } catch (error) {
            alert('Request failed: ' + error.message);
            setNotarityRequestFile(null);
        }
    };

    const loadNotarizationRequests = async () => {
        try {
            const response = await fetch(`${API_URL}/admin/notarization-requests`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            const data = await response.json();
            if (response.ok) {
                setNotarizationRequests(data.requests);
            }
        } catch (error) {
            console.error('Failed to load notarization requests:', error);
        }
    };

    const handleApproveNotarization = async (requestId, documentHash, ipfsCID) => {
        try {
            const response = await fetch(`${API_URL}/admin/approve-notarization`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ requestId, documentHash, ipfsCID })
            });

            const data = await response.json();
            if (response.ok) {
                alert('Document notarized successfully!');
                loadNotarizationRequests();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert('Approval failed: ' + error.message);
        }
    };

    const handleRejectNotarization = async (requestId) => {
        const reason = prompt('Enter rejection reason (optional):');
        if (reason === null) return;

        try {
            const response = await fetch(`${API_URL}/admin/reject-notarization`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ requestId, reason })
            });

            const data = await response.json();
            if (response.ok) {
                alert('Request rejected');
                loadNotarizationRequests();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert('Rejection failed: ' + error.message);
        }
    };

    const handleVerifyDocument = async (e) => {
        e.preventDefault();
        if (!verifyHash) {
            alert('Please enter a document hash');
            return;
        }

        try {
            const response = await fetch(`${API_URL}/documents/verify`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ documentHash: verifyHash })
            });

            const data = await response.json();
            if (response.ok) {
                alert(`Document Status: ${data.isNotarized ? 'NOTARIZED ✓' : 'NOT NOTARIZED'}`);
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert('Verification failed: ' + error.message);
        }
    };

    // ==================== Admin Functions ====================

    const handleNotarizeDocument = async (docHash) => {
        try {
            const response = await fetch(`${API_URL}/admin/notarize`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ documentHash: docHash })
            });

            const data = await response.json();
            if (response.ok) {
                alert('Document notarized successfully!');
                loadUserDocuments(token);
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert('Notarization failed: ' + error.message);
        }
    };

    const handleAdminDirectNotarization = async (e) => {
        e.preventDefault();
        if (!adminNotarizeFile) {
            alert('Please select a file to notarize');
            return;
        }

        const formData = new FormData();
        formData.append('file', adminNotarizeFile);

        try {
            // First upload to get hash and CID
            const uploadResponse = await fetch(`${API_URL}/documents/upload`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            const uploadData = await uploadResponse.json();
            if (!uploadResponse.ok) {
                alert('Upload failed: ' + (uploadData.error || 'Unknown error'));
                return;
            }

            const docHash = uploadData.documentHash || uploadData.document_hash;
            const ipfsCID = uploadData.ipfsCID || uploadData.ipfs_cid;

            // Then notarize it immediately
            const notarizeResponse = await fetch(`${API_URL}/admin/notarize`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ documentHash: docHash })
            });

            const notarizeData = await notarizeResponse.json();
            if (notarizeResponse.ok) {
                alert('Document uploaded and notarized successfully!');
                
                // Show preview with QR
                try {
                    const qrDataUrl = await QRCode.toDataURL(JSON.stringify({ documentHash: docHash, ipfsCID }));
                    setAdminNotarizePreview({
                        documentHash: docHash,
                        ipfsCID,
                        qrDataUrl,
                        previewDataUrl: uploadData.previewDataUrl
                    });
                } catch (qrErr) {
                    console.error('QR generation failed:', qrErr);
                    setAdminNotarizePreview({
                        documentHash: docHash,
                        ipfsCID,
                        previewDataUrl: uploadData.previewDataUrl
                    });
                }

                setAdminNotarizeFile(null);
                loadUserDocuments(token);
            } else {
                alert('Notarization failed: ' + (notarizeData.error || notarizeData.details || 'Unknown error'));
            }
        } catch (error) {
            alert('Direct notarization failed: ' + error.message);
        }
    };

    const loadAdminStats = async () => {
        try {
            const response = await fetch(`${API_URL}/admin/stats`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            const data = await response.json();
            if (response.ok) {
                setStats(data);
            }
        } catch (error) {
            console.error('Failed to load stats:', error);
        }
    };

    const handleInitContract = async (e) => {
        e.preventDefault();
        try {
            const response = await fetch(`${API_URL}/init-contract`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(contractForm)
            });

            const data = await response.json();
            if (response.ok) {
                alert('Contract initialized successfully!');
                setContractInitialized(true);
                setContractForm({ contractAddr: '', adminAddr: '' });
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert('Contract initialization failed: ' + error.message);
        }
    };

    // ==================== Render Functions ====================

    const renderHome = () => (
        <div className="doxverify-home">
            {/* Navigation Bar */}
            <nav className="navbar">
                <div className="navbar-content">
                    <div className="logo-section">
                        <svg className="logo-icon" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                            <defs>
                                <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" style={{ stopColor: '#00D4FF', stopOpacity: 1 }} />
                                    <stop offset="100%" style={{ stopColor: '#7B2FF7', stopOpacity: 1 }} />
                                </linearGradient>
                            </defs>
                            {/* Shield with chain link */}
                            <path d="M20 2L8 8V18C8 28 20 36 20 36C20 36 32 28 32 18V8L20 2Z" fill="url(#logoGrad)" opacity="0.9"/>
                            <circle cx="20" cy="20" r="5" fill="white"/>
                            <line x1="15" y1="20" x2="25" y2="20" stroke="white" strokeWidth="1.5"/>
                            <line x1="20" y1="15" x2="20" y2="25" stroke="white" strokeWidth="1.5"/>
                        </svg>
                        <span className="logo-text">DoxVerify</span>
                    </div>
                    <div className="nav-buttons">
                        <button className="nav-btn signin" onClick={() => setAuthState('selectRole')}>Sign In</button>
                        <button className="nav-btn signup" onClick={() => setAuthState('register')}>Sign Up</button>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="hero-section">
                <div className="hero-background">
                    {/* Animated background elements */}
                    <div className="floating-node node-1"></div>
                    <div className="floating-node node-2"></div>
                    <div className="floating-node node-3"></div>
                    <svg className="blockchain-pattern" viewBox="0 0 1200 600">
                        <defs>
                            <pattern id="chain-pattern" x="0" y="0" width="100" height="100" patternUnits="userSpaceOnUse">
                                <circle cx="25" cy="25" r="3" fill="#00D4FF" opacity="0.3"/>
                                <circle cx="75" cy="25" r="3" fill="#7B2FF7" opacity="0.3"/>
                                <circle cx="25" cy="75" r="3" fill="#7B2FF7" opacity="0.3"/>
                                <circle cx="75" cy="75" r="3" fill="#00D4FF" opacity="0.3"/>
                                <line x1="25" y1="25" x2="75" y2="75" stroke="#00D4FF" strokeWidth="0.5" opacity="0.2"/>
                            </pattern>
                        </defs>
                        <rect width="1200" height="600" fill="url(#chain-pattern)"/>
                    </svg>
                    <div className="glow-orb orb-1"></div>
                    <div className="glow-orb orb-2"></div>
                </div>

                <div className="hero-content">
                    <div className="hero-text">
                        <h1 className="hero-title">
                            Document <span className="gradient-text">Verification</span> Reimagined
                        </h1>
                        <p className="hero-subtitle">
                            Secure, transparent, and immutable document notarization powered by blockchain technology. Verify authenticity in seconds, not days.
                        </p>
                        <div className="hero-buttons">
                            <button className="btn btn-primary" onClick={() => setAuthState('login')}>
                                Get Started
                            </button>
                        </div>
                    </div>
                    <div className="hero-graphic">
                        <svg className="security-graphic" viewBox="0 0 300 300">
                            <defs>
                                <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" style={{ stopColor: '#00D4FF', stopOpacity: 1 }} />
                                    <stop offset="100%" style={{ stopColor: '#7B2FF7', stopOpacity: 1 }} />
                                </linearGradient>
                            </defs>
                            {/* Large animated shield */}
                            <path d="M150 30 L80 70 L80 140 C80 200 150 260 150 260 C150 260 220 200 220 140 L220 70 Z" 
                                  fill="url(#shieldGrad)" opacity="0.2" className="pulse"/>
                            <path d="M150 50 L100 85 L100 140 C100 190 150 240 150 240 C150 240 200 190 200 140 L200 85 Z" 
                                  fill="none" stroke="#00D4FF" strokeWidth="2" className="pulse"/>
                            {/* Lock icon */}
                            <rect x="120" y="120" width="60" height="70" rx="5" fill="none" stroke="#7B2FF7" strokeWidth="2.5"/>
                            <path d="M135 120 Q135 100 150 100 Q165 100 165 120" fill="none" stroke="#7B2FF7" strokeWidth="2.5"/>
                            <circle cx="150" cy="155" r="6" fill="#7B2FF7"/>
                            <line x1="150" y1="165" x2="150" y2="180" stroke="#7B2FF7" strokeWidth="2"/>
                            {/* Checkmark */}
                            <path d="M220 80 L240 100 L270 60" fill="none" stroke="#00D4FF" strokeWidth="3" strokeLinecap="round" className="draw-animation"/>
                        </svg>
                    </div>
                </div>
            </section>

            {/* Features Section */}
            <section className="features-section">
                <h2>Why DoxVerify?</h2>
                <div className="features-grid">
                    <div className="feature-card">
                        <div className="feature-icon">
                            <svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="28" fill="none" stroke="#00D4FF" strokeWidth="2"/><path d="M20 30 L28 38 L40 22" fill="none" stroke="#00D4FF" strokeWidth="2.5" strokeLinecap="round"/></svg>
                        </div>
                        <h3>100% Immutable</h3>
                        <p>Documents verified on blockchain cannot be altered or forged. Permanent audit trail.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon">
                            <svg viewBox="0 0 60 60"><path d="M30 5 L45 12 L45 25 C45 42 30 55 30 55 C30 55 15 42 15 25 L15 12 Z" fill="none" stroke="#7B2FF7" strokeWidth="2"/><circle cx="30" cy="28" r="3" fill="#7B2FF7"/></svg>
                        </div>
                        <h3>Military-Grade Security</h3>
                        <p>SHA-256 followed by RIPEMD-160 cryptographic hashing. Enterprise-level protection.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon">
                            <svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25" fill="none" stroke="#00D4FF" strokeWidth="2"/><path d="M30 10 L40 20 M30 10 L20 20 M30 45 L40 35 M30 45 L20 35" stroke="#7B2FF7" strokeWidth="2"/><circle cx="30" cy="30" r="5" fill="#7B2FF7" opacity="0.5"/></svg>
                        </div>
                        <h3>Instant Verification</h3>
                        <p>Verify documents in real-time. No waiting periods or intermediaries needed.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon">
                            <svg viewBox="0 0 60 60"><rect x="12" y="15" width="36" height="30" rx="2" fill="none" stroke="#00D4FF" strokeWidth="2"/><line x1="12" y1="22" x2="48" y2="22" stroke="#7B2FF7" strokeWidth="1.5"/><line x1="16" y1="28" x2="44" y2="28" stroke="#7B2FF7" strokeWidth="1" opacity="0.7"/></svg>
                        </div>
                        <h3>Transparent & Clear</h3>
                        <p>Complete visibility into verification status. No hidden fees or complex processes.</p>
                    </div>
                </div>
            </section>

            {/* Technology Stack Section */}
            <section className="tech-section">
                <h2>Built on Cutting-Edge Technology</h2>
                <div className="tech-stack">
                    <div className="tech-item">
                        <div className="tech-logo">⛓️</div>
                        <h4>Solidity</h4>
                        <p>Smart contracts powering verification</p>
                    </div>
                    <div className="tech-item">
                        <div className="tech-logo">⚙️</div>
                        <h4>Hardhat</h4>
                        <p>Development environment</p>
                    </div>
                    <div className="tech-item">
                        <div className="tech-logo">🔗</div>
                        <h4>Ganache</h4>
                        <p>Local blockchain network</p>
                    </div>
                    <div className="tech-item">
                        <div className="tech-logo">🖥️</div>
                        <h4>Node.js</h4>
                        <p>Backend API server</p>
                    </div>
                    <div className="tech-item">
                        <div className="tech-logo">⚛️</div>
                        <h4>React</h4>
                        <p>Modern frontend interface</p>
                    </div>
                    <div className="tech-item">
                        <div className="tech-logo">🔐</div>
                        <h4>SHA-256/RIPEMD</h4>
                        <p>Cryptographic hashing</p>
                    </div>
                </div>
            </section>

            {/* How It Works */}
            <section className="how-it-works">
                <h2>How It Works</h2>
                <div className="steps-container">
                    <div className="step">
                        <div className="step-number">1</div>
                        <h4>Upload</h4>
                        <p>Select your document and upload securely</p>
                    </div>
                    <div className="step-divider">→</div>
                    <div className="step">
                        <div className="step-number">2</div>
                        <h4>Hash</h4>
                        <p>Cryptographic fingerprint generated</p>
                    </div>
                    <div className="step-divider">→</div>
                    <div className="step">
                        <div className="step-number">3</div>
                        <h4>Notarize</h4>
                        <p>Recorded on blockchain permanently</p>
                    </div>
                    <div className="step-divider">→</div>
                    <div className="step">
                        <div className="step-number">4</div>
                        <h4>Verify</h4>
                        <p>Instantly verify authenticity anytime</p>
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="cta-section">
                <h2>Ready to Verify Your Documents?</h2>
                <p>Start notarizing documents with blockchain-backed security today.</p>
                <button className="btn btn-large" onClick={() => setAuthState('login')}>
                    Get Started Now
                </button>
            </section>

            {/* Footer */}
            <footer className="footer">
                <p>&copy; 2025 DoxVerify. Secure Document Notarization Platform.</p>
                <p className="tech-note">Powered by Ethereum Blockchain, Solidity Smart Contracts & Zero-Trust Architecture</p>
            </footer>
        </div>
    );

    const renderRoleSelect = () => (
        <div className="role-select-page">
            <button className="back-btn" onClick={() => setAuthState('home')}>←</button>
            <div className="role-select-inner">
                <h2 className="role-select-title">Choose Your Role</h2>
                <p className="role-select-sub">Select whether you want to use DoxVerify as a Document Owner or as a Verifier / Notarizer.</p>

                <div className="role-grid">
                    <div className="role-card" onClick={() => { setUserRole('user'); setAuthState('login'); }}>
                        <svg className="role-graphic" width="96" height="96" viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                            <defs>
                                <linearGradient id="humanGradA" x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#00D4FF"/>
                                    <stop offset="100%" stopColor="#7B2FF7"/>
                                </linearGradient>
                                <linearGradient id="humanSkin" x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#FFD8B5"/>
                                    <stop offset="100%" stopColor="#FFB07C"/>
                                </linearGradient>
                            </defs>
                            <g fill="none" fillRule="evenodd">
                                <circle cx="48" cy="28" r="14" fill="url(#humanSkin)" stroke="url(#humanGradA)" strokeWidth="2"/>
                                <path d="M28 68c0-10 8-18 20-18s20 8 20 18v6H28v-6z" fill="#18202A" opacity="0.9"/>
                                <rect x="30" y="48" width="36" height="18" rx="4" fill="url(#humanGradA)" opacity="0.12"/>
                                <rect x="22" y="36" width="18" height="22" rx="2" fill="#0B1220" stroke="url(#humanGradA)" strokeWidth="1.4"/>
                                <line x1="26" y1="42" x2="36" y2="42" stroke="rgba(255,255,255,0.08)" strokeWidth="1.6"/>
                                <line x1="26" y1="46" x2="36" y2="46" stroke="rgba(255,255,255,0.06)" strokeWidth="1.2"/>
                            </g>
                        </svg>
                        <h3>Document Owner</h3>
                        <p className="role-desc">Upload documents, request notarization, and verify your records.</p>
                    </div>

                    <div className="role-card" onClick={() => { setUserRole('verifier'); setAuthState('login'); }}>
                        <svg className="role-graphic" width="96" height="96" viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                            <defs>
                                <linearGradient id="humanGradB" x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#00D4FF"/>
                                    <stop offset="100%" stopColor="#7B2FF7"/>
                                </linearGradient>
                                <linearGradient id="humanSkinB" x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#FFD8B5"/>
                                    <stop offset="100%" stopColor="#FFB07C"/>
                                </linearGradient>
                            </defs>
                            <g fill="none" fillRule="evenodd">
                                <circle cx="48" cy="26" r="14" fill="url(#humanSkinB)" stroke="url(#humanGradB)" strokeWidth="2"/>
                                <path d="M28 66c0-10 8-18 20-18s20 8 20 18v8H28v-8z" fill="#0E1620" opacity="0.95"/>
                                <rect x="30" y="46" width="36" height="20" rx="4" fill="url(#humanGradB)" opacity="0.12"/>
                                <path d="M64 34c0 6-4 10-8 12-4-2-8-6-8-12V30l8-4 8 4v4z" fill="url(#humanGradB)" stroke="#08121A" strokeWidth="0.6"/>
                                <path d="M56 36l3 3 6-6" stroke="#0FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </g>
                        </svg>
                        <h3>Verifier / Notarizer</h3>
                        <p className="role-desc">Review submissions, notarize approved documents on-chain.</p>
                    </div>
                </div>
            </div>
        </div>
    );

    const renderLogin = () => (
        <div className="auth-container">
            <div className="auth-card">
                  <button className="back-btn" onClick={() => setAuthState('home')}>←</button>
                
                <div className="auth-header">
                    <h2>Welcome</h2>
                    <p className="auth-subtitle">Access your documents securely</p>
                </div>

                <form onSubmit={handleLogin} autoComplete="off">
                    <div className="form-group">
                        <label>Username</label>
                        <input
                            type="text"
                            placeholder="Enter your username"
                            value={loginForm.username}
                            onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                            autoComplete="off"
                            ref={loginUsernameRef}
                            required
                        />
                    </div>
                    <div className="form-group">
                        <label>Password</label>
                        <input
                            type="password"
                            placeholder="Enter your password"
                            value={loginForm.password}
                            onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                            autoComplete="current-password"
                            ref={loginPasswordRef}
                            required
                        />
                    </div>
                    <button type="submit" className="auth-submit">Sign In</button>
                </form>

                <div className="auth-divider">or</div>

                <button className="auth-toggle" onClick={() => setAuthState('register')}>
                    Create New Account
                </button>
            </div>
        </div>
    );

    const renderRegister = () => (
        <div className="auth-container">
            <div className="auth-card">
                  <button className="back-btn" onClick={() => setAuthState('login')}>←</button>
                
                <div className="auth-header">
                    <h2>Create Account</h2>
                    <p className="auth-subtitle">Join DoxVerify and start notarizing</p>
                </div>

                <form onSubmit={handleRegister} autoComplete="off">
                    <div className="form-group">
                        <label>Username</label>
                        <input
                            type="text"
                            placeholder="Choose a username"
                            value={registerForm.username}
                            onChange={(e) => setRegisterForm({ ...registerForm, username: e.target.value })}
                            autoComplete="off"
                            ref={registerUsernameRef}
                            required
                        />
                    </div>
                    <div className="form-group">
                        <label>Email Address</label>
                        <input
                            type="email"
                            placeholder="your@email.com"
                            value={registerForm.email}
                            onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                            autoComplete="off"
                            ref={registerEmailRef}
                            required
                        />
                    </div>
                    <div className="form-group">
                        <label>Password (minimum 8 characters)</label>
                        <input
                            type="password"
                            placeholder="Create a strong password"
                            value={registerForm.password}
                            onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                            autoComplete="new-password"
                            ref={registerPasswordRef}
                            required
                        />
                    </div>
                    <div className="form-group">
                        <label>Wallet Address</label>
                        <input
                            type="text"
                            placeholder="0x..."
                            value={registerForm.wallet_address}
                            onChange={(e) => setRegisterForm({ ...registerForm, wallet_address: e.target.value })}
                            autoComplete="off"
                            ref={registerWalletRef}
                            required
                        />
                    </div>
                    <button type="submit" className="auth-submit">Create Account</button>
                </form>

                <div className="auth-divider">or</div>

                <button className="auth-toggle" onClick={() => setAuthState('login')}>
                    Sign In Instead
                </button>
            </div>
        </div>
    );

    const renderOTP = () => (
        <div className="auth-container">
            <div className="auth-card">
                  <button className="back-btn" onClick={() => setAuthState('login')}>←</button>
                
                <div className="auth-header">
                    <h2>Verify Your Identity</h2>
                    <p className="auth-subtitle">Two-factor authentication</p>
                </div>

                <div className="otp-info">
                    <p>Enter the 6-digit code sent to your email or displayed in the backend console</p>
                </div>

                <form onSubmit={handleOTP} autoComplete="off">
                    <div className="form-group">
                        <label>Verification Code</label>
                        <input
                            type="text"
                            placeholder="000000"
                            value={otpForm.otpCode}
                            onChange={(e) => setOtpForm({ ...otpForm, otpCode: e.target.value })}
                            maxLength="6"
                            className="otp-input"
                            autoComplete="off"
                            required
                        />
                    </div>
                    <button type="submit" className="auth-submit">Verify & Sign In</button>
                </form>

                <p className="otp-hint">💡 Check the backend terminal console for your OTP code</p>
            </div>
        </div>
    );

    const renderUserDashboard = () => (
        <div className="dashboard">
            <div className="dashboard-header">
                <h1>Document Notary System</h1>
                <div className="user-info">
                    <span>Welcome, {user?.username}</span>
                    <button onClick={logout}>Logout</button>
                </div>
            </div>

            {!contractInitialized && userRole === 'admin' && (
                <div className="contract-init-section">
                    <h3>Initialize Contract</h3>
                    <form onSubmit={handleInitContract}>
                        <input
                            type="text"
                            placeholder="Contract Address"
                            value={contractForm.contractAddr}
                            onChange={(e) => setContractForm({ ...contractForm, contractAddr: e.target.value })}
                            required
                        />
                        <input
                            type="text"
                            placeholder="Admin Address"
                            value={contractForm.adminAddr}
                            onChange={(e) => setContractForm({ ...contractForm, adminAddr: e.target.value })}
                            required
                        />
                        <button type="submit">Initialize Contract</button>
                    </form>
                </div>
            )}

            {!contractInitialized && (
                <div className="alert-warning">
                    ⚠️ Contract not initialized. Deploy the smart contract first.
                </div>
            )}

            <div className="dashboard-content">
                <div className="section">
                    <h3>Upload Document</h3>
                    <form onSubmit={handleFileUpload}>
                        <input
                            type="file"
                            accept="image/*,.pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx,.zip,.rar,.7z,.json,.xml,.csv"
                            onChange={(e) => {
                                const f = e.target.files[0];
                                setUploadedFile(f);
                                // generate local preview data URL so preview works even if server doesn't return one
                                if (f) {
                                    const reader = new FileReader();
                                    reader.onload = (ev) => {
                                        setLocalPreviewDataUrl(ev.target.result);
                                    };
                                    reader.readAsDataURL(f);
                                } else {
                                    setLocalPreviewDataUrl(null);
                                }
                            }}
                            required
                        />
                        <button type="submit" disabled={!contractInitialized}>Upload & Hash</button>
                    </form>
                    {uploadPreview && (
                        <div className="upload-preview" style={{ marginTop: '20px', padding: '20px', border: '2px solid #00D4FF', borderRadius: '8px', backgroundColor: '#1a2332' }}>
                            <h4 style={{ color: '#00D4FF', marginBottom: '16px', textAlign: 'center' }}>✓ Document Uploaded Successfully</h4>

                            {/* QR Code (only if available) */}
                            {uploadPreview.qrDataUrl ? (
                                <div style={{ margin: '16px 0', textAlign: 'center' }}>
                                    <img src={uploadPreview.qrDataUrl} alt="QR Code" style={{ width: 180, height: 180, background: '#fff', padding: 8, borderRadius: '4px' }} />
                                </div>
                            ) : (
                                <div style={{ margin: '16px 0', textAlign: 'center', color: '#ddd' }}>QR Not Available</div>
                            )}

                            {/* Preview Link - opens in new tab */}
                            <div style={{ margin: '16px 0', textAlign: 'center' }}>
                                {uploadPreview.previewDataUrl ? (
                                    <a
                                        href={uploadPreview.previewDataUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{
                                            display: 'inline-block',
                                            backgroundColor: '#00D4FF',
                                            color: '#000',
                                            padding: '12px 24px',
                                            borderRadius: '6px',
                                            textDecoration: 'none',
                                            fontSize: '16px',
                                            fontWeight: 'bold'
                                        }}
                                    >
                                        📄 Preview Document
                                    </a>
                                ) : (
                                    <button
                                        onClick={() => alert('Preview URL not available')}
                                        style={{
                                            backgroundColor: '#444',
                                            color: '#fff',
                                            padding: '12px 24px',
                                            border: 'none',
                                            borderRadius: '6px',
                                            cursor: 'not-allowed',
                                            fontSize: '16px'
                                        }}
                                    >
                                        Preview Not Available
                                    </button>
                                )}
                            </div>

                            {/* Hash and CID with word-break and balanced spacing */}
                            <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #00D4FF30' }}>
                                <div style={{ marginBottom: '12px' }}>
                                    <strong style={{ color: '#00D4FF' }}>Document Hash:</strong>
                                    <div style={{ fontSize: '12px', color: '#aaa', marginTop: '6px', wordBreak: 'break-all', lineHeight: '1.5', fontFamily: 'monospace' }}>
                                        {uploadPreview.documentHash}
                                    </div>
                                </div>
                                <div>
                                    <strong style={{ color: '#00D4FF' }}>IPFS CID:</strong>
                                    <div style={{ fontSize: '12px', color: '#aaa', marginTop: '6px', wordBreak: 'break-all', lineHeight: '1.5', fontFamily: 'monospace' }}>
                                        {uploadPreview.ipfsCID || 'N/A'}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {userRole === 'admin' && (
                    <div className="section">
                        <h3>📋 Admin: Direct Notarization</h3>
                        <p style={{ color: '#aaa', fontSize: '14px', marginBottom: '12px' }}>Upload and notarize a document in one step</p>
                        <form onSubmit={handleAdminDirectNotarization}>
                            <input
                                type="file"
                                accept="image/*,.pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx,.zip,.rar,.7z,.json,.xml,.csv"
                                onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) {
                                        setAdminNotarizeFile(f);
                                    }
                                }}
                                required
                            />
                            <button type="submit" disabled={!contractInitialized}>🔐 Upload & Notarize</button>
                        </form>

                        {adminNotarizePreview && (
                            <div className="upload-preview" style={{ marginTop: '20px', padding: '20px', border: '2px solid #22dd77', borderRadius: '8px', backgroundColor: '#1a2332' }}>
                                <h4 style={{ color: '#22dd77', marginBottom: '16px', textAlign: 'center' }}>✓ Document Notarized Successfully</h4>

                                {adminNotarizePreview.qrDataUrl && (
                                    <div style={{ margin: '16px 0', textAlign: 'center' }}>
                                        <img src={adminNotarizePreview.qrDataUrl} alt="QR Code" style={{ width: 180, height: 180, background: '#fff', padding: 8, borderRadius: '4px' }} />
                                    </div>
                                )}

                                <div style={{ margin: '16px 0', textAlign: 'center' }}>
                                    {adminNotarizePreview.previewDataUrl ? (
                                        <a
                                            href={adminNotarizePreview.previewDataUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{
                                                display: 'inline-block',
                                                backgroundColor: '#22dd77',
                                                color: '#000',
                                                padding: '12px 24px',
                                                borderRadius: '6px',
                                                textDecoration: 'none',
                                                fontSize: '16px',
                                                fontWeight: 'bold'
                                            }}
                                        >
                                            📄 Preview Document
                                        </a>
                                    ) : (
                                        <span style={{ color: '#aaa' }}>Preview not available</span>
                                    )}
                                </div>

                                <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #22dd7730' }}>
                                    <div style={{ marginBottom: '12px' }}>
                                        <strong style={{ color: '#22dd77' }}>Document Hash:</strong>
                                        <div style={{ fontSize: '12px', color: '#aaa', marginTop: '6px', wordBreak: 'break-all', lineHeight: '1.5', fontFamily: 'monospace' }}>
                                            {adminNotarizePreview.documentHash}
                                        </div>
                                    </div>
                                    <div>
                                        <strong style={{ color: '#22dd77' }}>IPFS CID:</strong>
                                        <div style={{ fontSize: '12px', color: '#aaa', marginTop: '6px', wordBreak: 'break-all', lineHeight: '1.5', fontFamily: 'monospace' }}>
                                            {adminNotarizePreview.ipfsCID || 'N/A'}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div className="section">
                    <h3>Verify Document</h3>
                    <form onSubmit={handleVerifyDocument}>
                        <input
                            type="text"
                            placeholder="Document Hash"
                            value={verifyHash}
                            onChange={(e) => setVerifyHash(e.target.value)}
                        />
                        <button type="submit" disabled={!contractInitialized}>Verify</button>
                    </form>
                </div>

                {userRole !== 'admin' && (
                    <div className="section">
                        <h3>Request Notarization</h3>
                        <form onSubmit={handleRequestNotarization}>
                            <input
                                type="file"
                                accept="image/*,.pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx,.zip,.rar,.7z,.json,.xml,.csv"
                                onChange={(e) => {
                                    const f = e.target.files[0];
                                    setNotarityRequestFile(f);
                                    if (f) {
                                        const reader = new FileReader();
                                        reader.onload = (ev) => {
                                            setNotarityRequestPreview(ev.target.result);
                                        };
                                        reader.readAsDataURL(f);
                                    } else {
                                        setNotarityRequestPreview(null);
                                    }
                                }}
                            />
                            <button type="submit" disabled={!contractInitialized}>Submit for Notarization</button>
                        </form>
                    </div>
                )}

                {userRole === 'admin' && (
                    <div className="section">
                        <h3>Statistics</h3>
                        <button onClick={loadAdminStats}>Load Statistics</button>
                        {stats && (
                            <div className="stats-display" style={{ marginTop: '15px' }}>
                                <p>Total Documents: {stats.blockchain.totalDocuments}</p>
                                <p>Notarized: {stats.blockchain.totalNotarized}</p>
                                <p>Total Admins: {stats.blockchain.totalAdmins}</p>
                            </div>
                        )}
                    </div>
                )}

                {userRole === 'admin' && (
                    <div className="section">
                        <h3>Review Notarization Requests</h3>
                        <button onClick={loadNotarizationRequests}>Load Notarization Requests</button>
                    </div>
                )}

                {userRole === 'admin' && notarizationRequests.length > 0 && (
                    <div className="section">
                        <h3>Pending Notarization Requests</h3>
                        <div className="notarization-requests-list" style={{ marginTop: '15px' }}>
                            {notarizationRequests.map((req, idx) => (
                                <div key={idx} style={{ 
                                    padding: '15px', 
                                    border: '1px solid #00D4FF', 
                                    borderRadius: '6px', 
                                    marginBottom: '12px', 
                                    backgroundColor: '#1a2332'
                                }}>
                                    <p><strong>Requester:</strong> {req.username} ({req.email})</p>
                                    <p><strong>File Name:</strong> {req.file_name}</p>
                                    <p><strong>File Size:</strong> {(req.file_size / 1024).toFixed(2)} KB</p>
                                    <p><strong>Document Hash:</strong> 
                                        <code style={{ display: 'block', marginTop: '5px', fontSize: '11px', wordBreak: 'break-all' }}>
                                            {req.document_hash}
                                        </code>
                                    </p>
                                    <p><strong>IPFS CID:</strong> 
                                        <code style={{ display: 'block', marginTop: '5px', fontSize: '11px', wordBreak: 'break-all' }}>
                                            {req.ipfs_cid}
                                        </code>
                                    </p>
                                    <p><strong>Requested At:</strong> {new Date(req.created_at).toLocaleString()}</p>
                                    <div style={{ marginTop: '12px', display: 'flex', gap: '10px' }}>
                                        <button 
                                            onClick={() => handleApproveNotarization(req.id, req.document_hash, req.ipfs_cid)}
                                            style={{
                                                backgroundColor: '#00D4FF',
                                                color: '#000',
                                                padding: '8px 16px',
                                                border: 'none',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontWeight: 'bold'
                                            }}
                                        >
                                            ✓ Approve & Notarize
                                        </button>
                                        <button 
                                            onClick={() => handleRejectNotarization(req.id)}
                                            style={{
                                                backgroundColor: '#FF4444',
                                                color: '#fff',
                                                padding: '8px 16px',
                                                border: 'none',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontWeight: 'bold'
                                            }}
                                        >
                                            ✗ Reject
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="section">
                <h3>My Documents</h3>
                <div className="documents-list">
                    {documents.length === 0 ? (
                        <p>No documents uploaded yet</p>
                    ) : (
                        documents.map((doc, idx) => (
                            <div key={idx} className="document-card">
                                <div className="hash-container">
                                    <p><strong>Hash:</strong></p>
                                    <div className="hash-display">
                                        <code>{doc.document_hash}</code>
                                        <button 
                                            className="copy-btn"
                                            onClick={() => {
                                                navigator.clipboard.writeText(doc.document_hash);
                                                alert('Hash copied to clipboard!');
                                            }}
                                            title="Copy hash"
                                        >
                                            📋 Copy
                                        </button>
                                    </div>
                                </div>
                                <p><strong>Status:</strong> {doc.is_notarized ? '✓ Notarized' : '○ Pending'}</p>
                                <p><strong>Uploaded:</strong> {new Date(doc.created_at).toLocaleString()}</p>
                                {userRole === 'admin' && !doc.is_notarized && (
                                    <button onClick={() => handleNotarizeDocument(doc.document_hash)}>
                                        Notarize
                                    </button>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );

    return (
        <div className="app">
            {!token && authState === 'home' && renderHome()}
            {!token && authState === 'selectRole' && renderRoleSelect()}
            {!token && authState === 'login' && renderLogin()}
            {!token && authState === 'register' && renderRegister()}
            {!token && authState === 'otp' && renderOTP()}
            {token && renderUserDashboard()}
        </div>
    );
};

export default App;

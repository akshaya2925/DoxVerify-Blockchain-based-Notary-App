// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title Notary
 * @dev Secure Blockchain Notary System for document verification and notarization
 */

contract Notary {
    
    // ==================== Data Structures ====================
    
    enum UserRole { User, Admin }
    
    struct User {
        address userAddress;
        string username;
        UserRole role;
        bool isActive;
        uint256 registrationTime;
    }
    
    struct Document {
        bytes32 documentHash;
        address uploader;
        string ipfsCID;
        uint256 uploadTime;
        bool isNotarized;
        address notarizedBy;
        uint256 notarizedTime;
        uint256 verificationCount;
    }
    
    // ==================== State Variables ====================
    
    address public contractOwner;
    
    mapping(address => User) public users;
    mapping(bytes32 => Document) public documents;
    mapping(address => bytes32[]) public userDocuments;
    
    address[] public admins;
    
    uint256 public totalDocuments;
    uint256 public totalNotarizations;
    
    // ==================== Events ====================
    
    event UserRegistered(
        address indexed userAddress,
        string username,
        UserRole role,
        uint256 timestamp
    );
    
    event AdminAdded(
        address indexed adminAddress,
        address indexed addedBy,
        uint256 timestamp
    );
    
    event DocumentUploaded(
        bytes32 indexed documentHash,
        address indexed uploader,
        string ipfsCID,
        uint256 timestamp
    );
    
    event DocumentNotarized(
        bytes32 indexed documentHash,
        address indexed notarizedBy,
        uint256 timestamp
    );
    
    event DocumentVerified(
        bytes32 indexed documentHash,
        address indexed verifier,
        bool isValid,
        uint256 timestamp
    );
    
    event UserRoleUpdated(
        address indexed userAddress,
        UserRole newRole,
        uint256 timestamp
    );
    
    // ==================== Modifiers ====================
    
    modifier onlyOwner() {
        require(msg.sender == contractOwner, "Only contract owner can call this");
        _;
    }
    
    modifier onlyAdmin() {
        require(
            users[msg.sender].role == UserRole.Admin && users[msg.sender].isActive,
            "Only active admins can call this"
        );
        _;
    }
    
    modifier onlyRegisteredUser() {
        require(users[msg.sender].isActive, "User is not registered or inactive");
        _;
    }
    
    modifier validDocument(bytes32 _documentHash) {
        require(documents[_documentHash].uploadTime > 0, "Document does not exist");
        _;
    }
    
    // ==================== Constructor ====================
    
    constructor() {
        contractOwner = msg.sender;
        // Register contract owner as first admin
        users[msg.sender] = User({
            userAddress: msg.sender,
            username: "ContractOwner",
            role: UserRole.Admin,
            isActive: true,
            registrationTime: block.timestamp
        });
        admins.push(msg.sender);
    }
    
    // ==================== User Registration & Management ====================
    
    /**
     * @dev Register a new user with a specific role
     * @param _username The username for the new user
     * @param _role The role to assign (0=User, 1=Admin)
     */
    function registerUser(
        string calldata _username,
        uint8 _role
    ) external onlyAdmin {
        require(bytes(_username).length > 0, "Username cannot be empty");
        require(bytes(_username).length <= 50, "Username too long");
        require(users[msg.sender].isActive, "Caller must be an active user");
        
        address userAddress = msg.sender;
        require(!users[userAddress].isActive, "User already registered");
        
        UserRole role = _role == 1 ? UserRole.Admin : UserRole.User;
        
        users[userAddress] = User({
            userAddress: userAddress,
            username: _username,
            role: role,
            isActive: true,
            registrationTime: block.timestamp
        });
        
        if (role == UserRole.Admin) {
            admins.push(userAddress);
            emit AdminAdded(userAddress, msg.sender, block.timestamp);
        }
        
        emit UserRegistered(userAddress, _username, role, block.timestamp);
    }
    
    /**
     * @dev Add a new admin (only existing admins can do this)
     * @param _newAdminAddress The address to promote to admin
     */
    function addAdmin(address _newAdminAddress) external onlyAdmin {
        require(_newAdminAddress != address(0), "Invalid address");
        require(users[_newAdminAddress].isActive, "User must be registered first");
        require(users[_newAdminAddress].role != UserRole.Admin, "Already an admin");
        
        users[_newAdminAddress].role = UserRole.Admin;
        admins.push(_newAdminAddress);
        
        emit AdminAdded(_newAdminAddress, msg.sender, block.timestamp);
        emit UserRoleUpdated(_newAdminAddress, UserRole.Admin, block.timestamp);
    }
    
    /**
     * @dev Check if an address is an active admin
     */
    function isAdmin(address _address) external view returns (bool) {
        return users[_address].role == UserRole.Admin && users[_address].isActive;
    }
    
    /**
     * @dev Get total number of admins
     */
    function getAdminCount() external view returns (uint256) {
        return admins.length;
    }
    
    // ==================== Document Operations ====================
    
    /**
     * @dev Upload a new document for notarization
     * @param _documentHash The RIPEMD-160 hash of the document
     * @param _ipfsCID The IPFS CID where the document is stored
     */
    function uploadDocument(
        bytes32 _documentHash,
        string calldata _ipfsCID
    ) external onlyRegisteredUser {
        require(_documentHash != bytes32(0), "Invalid document hash");
        require(bytes(_ipfsCID).length > 0, "IPFS CID cannot be empty");
        require(documents[_documentHash].uploadTime == 0, "Document already exists");
        
        Document memory newDoc = Document({
            documentHash: _documentHash,
            uploader: msg.sender,
            ipfsCID: _ipfsCID,
            uploadTime: block.timestamp,
            isNotarized: false,
            notarizedBy: address(0),
            notarizedTime: 0,
            verificationCount: 0
        });
        
        documents[_documentHash] = newDoc;
        userDocuments[msg.sender].push(_documentHash);
        totalDocuments++;
        
        emit DocumentUploaded(_documentHash, msg.sender, _ipfsCID, block.timestamp);
    }
    
    /**
     * @dev Notarize (verify and sign) a document by an admin
     * @param _documentHash The hash of the document to notarize
     */
    function notarizeDocument(
        bytes32 _documentHash
    ) external onlyAdmin validDocument(_documentHash) {
        require(!documents[_documentHash].isNotarized, "Document already notarized");
        
        documents[_documentHash].isNotarized = true;
        documents[_documentHash].notarizedBy = msg.sender;
        documents[_documentHash].notarizedTime = block.timestamp;
        totalNotarizations++;
        
        emit DocumentNotarized(_documentHash, msg.sender, block.timestamp);
    }
    
    /**
     * @dev Verify if a document exists and get its details
     * @param _documentHash The hash of the document to verify
     */
    function verifyDocument(
        bytes32 _documentHash
    ) external validDocument(_documentHash) returns (bool) {
        documents[_documentHash].verificationCount++;
        
        emit DocumentVerified(
            _documentHash,
            msg.sender,
            documents[_documentHash].isNotarized,
            block.timestamp
        );
        
        return documents[_documentHash].isNotarized;
    }
    
    /**
     * @dev Get complete document details
     */
    function getDocumentDetails(bytes32 _documentHash)
        external
        view
        validDocument(_documentHash)
        returns (
            address uploader,
            string memory ipfsCID,
            uint256 uploadTime,
            bool isNotarized,
            address notarizedBy,
            uint256 notarizedTime,
            uint256 verificationCount
        )
    {
        Document memory doc = documents[_documentHash];
        return (
            doc.uploader,
            doc.ipfsCID,
            doc.uploadTime,
            doc.isNotarized,
            doc.notarizedBy,
            doc.notarizedTime,
            doc.verificationCount
        );
    }
    
    /**
     * @dev Get all document hashes for a user
     */
    function getUserDocuments(address _userAddress)
        external
        view
        returns (bytes32[] memory)
    {
        return userDocuments[_userAddress];
    }
    
    /**
     * @dev Get user information
     */
    function getUser(address _userAddress)
        external
        view
        returns (string memory username, UserRole role, bool isActive, uint256 registrationTime)
    {
        User memory user = users[_userAddress];
        return (user.username, user.role, user.isActive, user.registrationTime);
    }
    
    /**
     * @dev Get contract statistics
     */
    function getContractStats()
        external
        view
        returns (uint256 totalDocs, uint256 totalNotarized, uint256 totalAdmins)
    {
        return (totalDocuments, totalNotarizations, admins.length);
    }
}

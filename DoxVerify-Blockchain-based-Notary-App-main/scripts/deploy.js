const hre = require("hardhat");

async function main() {
    console.log("Deploying Notary contract...");
    
    // Get the contract factory and signer
    const [deployer] = await hre.ethers.getSigners();
    const Notary = await hre.ethers.getContractFactory("Notary");
    
    // Deploy the contract
    const notary = await Notary.deploy();
    
    // Wait for deployment to finish (ethers v6 syntax)
    await notary.waitForDeployment();
    
    const contractAddress = await notary.getAddress();
    const deployerAddress = deployer.address;
    
    console.log("\n╔════════════════════════════════════════════════════════╗");
    console.log("║     Notary Smart Contract Deployed Successfully!       ║");
    console.log("╚════════════════════════════════════════════════════════╝");
    console.log("\nDeployment Details:");
    console.log("━".repeat(55));
    console.log(`Contract Address: ${contractAddress}`);
    console.log(`Deployer Address: ${deployerAddress}`);
    console.log(`Network: Ganache (http://127.0.0.1:7545)`);
    console.log(`Block Number: ${await hre.ethers.provider.getBlockNumber()}`);
    console.log("\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });

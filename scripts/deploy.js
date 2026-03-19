const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying ChainWorkEscrow with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH");

  const ChainWorkEscrow = await ethers.getContractFactory("ChainWorkEscrow");
  const contract = await ChainWorkEscrow.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("✅ ChainWorkEscrow deployed to:", address);
  console.log("\nUpdate js/contract.js with this address:");
  console.log(`const CONTRACT_ADDRESS = "${address}";`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying BscRouter with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

  const BscRouter = await ethers.getContractFactory("BscRouter");
  const router = await BscRouter.deploy(deployer.address); // relayer = deployer initially

  await router.waitForDeployment();
  const address = await router.getAddress();

  console.log("BscRouter deployed to:", address);
  console.log("Relayer set to:", deployer.address);
  console.log("");
  console.log("Next steps:");
  console.log("1. Update src/lib/contracts.ts with the new address");
  console.log("2. Set the relayer address to your backend relayer wallet");
  console.log("3. Verify the contract on BscScan:");
  console.log(`   npx hardhat verify --network bsc ${address} ${deployer.address}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying EthRouter with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

  // Ethereum Mainnet addresses
  const USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
  const WETH = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";
  const UNISWAP_V3_ROUTER = "0xE592427A0AEce92De3Edee1F18E0157C05861564";

  const EthRouter = await ethers.getContractFactory("EthRouter");
  const router = await EthRouter.deploy(deployer.address); // relayer = deployer initially

  await router.waitForDeployment();
  const address = await router.getAddress();

  console.log("EthRouter deployed to:", address);
  console.log("Relayer set to:", deployer.address);
  console.log("");
  console.log("Next steps:");
  console.log("1. Update src/lib/contracts.ts with the new address");
  console.log("2. Set the relayer address to your backend relayer wallet");
  console.log("3. Verify the contract on Etherscan:");
  console.log(`   npx hardhat verify --network ethereum ${address} ${deployer.address}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

# Deploying TronRouter on TRON Mainnet

TronRouter.sol cannot be deployed using Hardhat directly since TRON uses a different VM.
Use **TronIDE** or **tronbox** to deploy.

## Option 1: TronIDE (Recommended)

1. Go to https://www.tronide.io/
2. Create a new workspace and paste `TronRouter.sol`
3. Add OpenZeppelin contracts as dependencies
4. Compile with Solidity 0.8.19
5. Deploy with the following constructor parameters:
   - `_usdt`: `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t` (USDT TRC20)
   - `_platformFeeAddress`: `TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj`
   - `_cBridgeAddress`: The cBridge contract address on TRON (check https://cbridge-docs.celer.network/)
6. After deployment, update `src/lib/cbridge.ts` `TRON_ROUTER_ADDRESS` with the deployed address

## Option 2: TronBox

```bash
npm install -g tronbox
tronbox compile
tronbox migrate --network mainnet
```

## Post-Deployment Checklist

- [ ] Verify contract source on TronScan
- [ ] Set supported chains (Ethereum=1, BSC=56)
- [ ] Fund the contract with TRX for energy/bandwidth
- [ ] Test with a small amount first
- [ ] Update `TRON_ROUTER_ADDRESS` in `src/lib/cbridge.ts`

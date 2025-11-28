// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title EthRouter
 * @dev Router contract for receiving bridged assets on Ethereum and performing swaps
 * Handles USDT -> USDC and USDC -> ETH swaps via Uniswap V3
 */
contract EthRouter is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // Token addresses on Ethereum
    address public constant USDT = 0xdAC17F958D2ee523a2206206994597C13D831ec7;
    address public constant USDC = 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48;
    address public constant WETH = 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2;
    
    // Uniswap V3 Router
    address public constant UNISWAP_ROUTER = 0xE592427A0AEce92De3Edee1F18E0157C05861564;
    
    // cBridge contract
    address public cBridgeContract;
    
    // Relayer address (authorized to execute flash swaps)
    address public relayer;
    
    // Minimum amount for swap (to avoid dust)
    uint256 public minSwapAmount = 1e6; // 1 USDT/USDC (6 decimals)
    
    // Slippage tolerance in basis points (100 = 1%)
    uint256 public slippageTolerance = 50; // 0.5%
    
    // Events
    event SwapExecuted(
        address indexed recipient,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        bytes32 orderId
    );
    
    event SwapUsdcToEth(
        address indexed recipient,
        uint256 usdcIn,
        uint256 ethOut,
        bytes32 orderId
    );
    
    event TokensDelivered(
        address indexed recipient,
        address token,
        uint256 amount,
        bytes32 orderId
    );
    
    event SlippageToleranceUpdated(uint256 oldValue, uint256 newValue);
    event MinSwapAmountUpdated(uint256 oldValue, uint256 newValue);
    event CBridgeContractUpdated(address oldAddress, address newAddress);
    event RelayerUpdated(address oldAddress, address newAddress);

    modifier onlyRelayer() {
        require(msg.sender == relayer || msg.sender == owner(), "Not authorized");
        _;
    }

    constructor(address _cBridgeContract) Ownable(msg.sender) {
        require(_cBridgeContract != address(0), "Invalid cBridge address");
        cBridgeContract = _cBridgeContract;
        relayer = msg.sender;
    }

    /**
     * @dev Execute swap from USDT to USDC and deliver to recipient
     * Called after receiving bridged USDT from cBridge
     */
    function swapAndDeliver(
        address recipient,
        uint256 amountIn,
        uint256 minAmountOut,
        bytes32 orderId
    ) external nonReentrant {
        require(recipient != address(0), "Invalid recipient");
        require(amountIn >= minSwapAmount, "Amount too small");
        
        // Transfer USDT from caller (typically cBridge or relayer)
        IERC20(USDT).safeTransferFrom(msg.sender, address(this), amountIn);
        
        // Approve Uniswap Router
        IERC20(USDT).safeApprove(UNISWAP_ROUTER, amountIn);
        
        // Execute swap via Uniswap V3
        uint256 amountOut = _executeSwap(amountIn, minAmountOut);
        
        // Deliver USDC to recipient
        IERC20(USDC).safeTransfer(recipient, amountOut);
        
        emit SwapExecuted(recipient, USDT, USDC, amountIn, amountOut, orderId);
    }

    /**
     * @dev Deliver tokens directly without swap
     * Used when destination token is USDT
     */
    function deliverDirect(
        address recipient,
        address token,
        uint256 amount,
        bytes32 orderId
    ) external nonReentrant {
        require(recipient != address(0), "Invalid recipient");
        require(amount > 0, "Amount must be positive");
        require(token == USDT || token == USDC, "Unsupported token");
        
        // Transfer tokens from caller
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        
        // Deliver to recipient
        IERC20(token).safeTransfer(recipient, amount);
        
        emit TokensDelivered(recipient, token, amount, orderId);
    }

    /**
     * @dev Internal function to execute Uniswap V3 swap
     */
    function _executeSwap(
        uint256 amountIn,
        uint256 minAmountOut
    ) internal returns (uint256 amountOut) {
        // Uniswap V3 ExactInputSingle parameters
        ISwapRouter.ExactInputSingleParams memory params = ISwapRouter.ExactInputSingleParams({
            tokenIn: USDT,
            tokenOut: USDC,
            fee: 500, // 0.05% pool fee (most liquid for stablecoins)
            recipient: address(this),
            deadline: block.timestamp + 300, // 5 minute deadline
            amountIn: amountIn,
            amountOutMinimum: minAmountOut,
            sqrtPriceLimitX96: 0
        });
        
        amountOut = ISwapRouter(UNISWAP_ROUTER).exactInputSingle(params);
        
        return amountOut;
    }

    /**
     * @dev Execute swap from USDC to ETH (Flash Swap)
     * Called after cross-chain USDC arrives
     * @param recipient Address to receive ETH
     * @param amountIn Amount of USDC to swap (in 6 decimals)
     * @param amountOutMin Minimum ETH to receive (slippage protection)
     * @param orderId Order ID for tracking
     */
    function swapUsdcToEth(
        address recipient,
        uint256 amountIn,
        uint256 amountOutMin,
        bytes32 orderId
    ) external onlyRelayer nonReentrant returns (uint256 ethOut) {
        require(recipient != address(0), "Invalid recipient");
        require(amountIn >= minSwapAmount, "Amount too small");
        
        // Check contract has enough USDC
        uint256 usdcBalance = IERC20(USDC).balanceOf(address(this));
        require(usdcBalance >= amountIn, "Insufficient USDC balance");
        
        // Approve Uniswap Router
        IERC20(USDC).safeApprove(UNISWAP_ROUTER, amountIn);
        
        // Execute swap USDC -> WETH via Uniswap V3
        ISwapRouter.ExactInputSingleParams memory params = ISwapRouter.ExactInputSingleParams({
            tokenIn: USDC,
            tokenOut: WETH,
            fee: 500, // 0.05% pool fee
            recipient: address(this),
            deadline: block.timestamp + 300,
            amountIn: amountIn,
            amountOutMinimum: amountOutMin,
            sqrtPriceLimitX96: 0
        });
        
        uint256 wethOut = ISwapRouter(UNISWAP_ROUTER).exactInputSingle(params);
        require(wethOut >= amountOutMin, "Slippage too high");
        
        // Unwrap WETH to ETH
        IWETH(WETH).withdraw(wethOut);
        
        // Send ETH to recipient
        (bool success, ) = recipient.call{value: wethOut}("");
        require(success, "ETH transfer failed");
        
        emit SwapUsdcToEth(recipient, amountIn, wethOut, orderId);
        
        return wethOut;
    }

    /**
     * @dev Calculate minimum output with slippage
     */
    function calculateMinOutput(uint256 amountIn) public view returns (uint256) {
        // For stablecoins, 1:1 ratio minus slippage
        return amountIn * (10000 - slippageTolerance) / 10000;
    }

    /**
     * @dev Calculate minimum ETH output with slippage
     * @param amountIn USDC amount (6 decimals)
     * @param currentPrice Current USDC/ETH price (ETH price in USDC, e.g., 3000e6 = 3000 USDC per ETH)
     */
    function calculateMinEthOutput(uint256 amountIn, uint256 currentPrice) public view returns (uint256) {
        // Convert USDC (6 decimals) to ETH (18 decimals)
        // amountIn is in 6 decimals, currentPrice is USDC per ETH in 6 decimals
        uint256 expectedEth = (amountIn * 1e18) / currentPrice;
        return expectedEth * (10000 - slippageTolerance) / 10000;
    }

    /**
     * @dev Update slippage tolerance (owner only)
     */
    function setSlippageTolerance(uint256 _slippageTolerance) external onlyOwner {
        require(_slippageTolerance <= 1000, "Slippage too high"); // Max 10%
        emit SlippageToleranceUpdated(slippageTolerance, _slippageTolerance);
        slippageTolerance = _slippageTolerance;
    }

    /**
     * @dev Update minimum swap amount (owner only)
     */
    function setMinSwapAmount(uint256 _minSwapAmount) external onlyOwner {
        emit MinSwapAmountUpdated(minSwapAmount, _minSwapAmount);
        minSwapAmount = _minSwapAmount;
    }

    /**
     * @dev Update cBridge contract address (owner only)
     */
    function setCBridgeContract(address _cBridgeContract) external onlyOwner {
        require(_cBridgeContract != address(0), "Invalid address");
        emit CBridgeContractUpdated(cBridgeContract, _cBridgeContract);
        cBridgeContract = _cBridgeContract;
    }

    /**
     * @dev Update relayer address (owner only)
     */
    function setRelayer(address _relayer) external onlyOwner {
        require(_relayer != address(0), "Invalid address");
        emit RelayerUpdated(relayer, _relayer);
        relayer = _relayer;
    }

    /**
     * @dev Emergency withdraw stuck tokens (owner only)
     */
    function emergencyWithdraw(address token, uint256 amount) external onlyOwner {
        if (token == address(0)) {
            (bool success, ) = owner().call{value: amount}("");
            require(success, "ETH transfer failed");
        } else {
            IERC20(token).safeTransfer(owner(), amount);
        }
    }

    /**
     * @dev Receive ETH for unwrapping WETH
     */
    receive() external payable {}
}

// Uniswap V3 Router Interface
interface ISwapRouter {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }
    
    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

// WETH Interface
interface IWETH {
    function deposit() external payable;
    function withdraw(uint256 wad) external;
    function balanceOf(address account) external view returns (uint256);
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title BscRouter
 * @dev Router contract for receiving bridged assets on BSC and performing swaps
 * Handles USDT -> BNB swaps via PancakeSwap V3
 */
contract BscRouter is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // Token addresses on BSC
    address public constant USDT = 0x55d398326f99059fF775485246999027B3197955;
    address public constant WBNB = 0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c;
    
    // PancakeSwap V3 Smart Router
    address public constant PANCAKE_ROUTER = 0x13f4EA83D0bd40E75C8222255bc855a974568Dd4;
    
    // Relayer address (authorized to execute swaps)
    address public relayer;
    
    // Minimum amount for swap (to avoid dust)
    uint256 public minSwapAmount = 1e18; // 1 USDT (18 decimals on BSC)
    
    // Slippage tolerance in basis points (100 = 1%)
    uint256 public slippageTolerance = 50; // 0.5%
    
    // Events
    event SwapUsdtToBnb(
        address indexed recipient,
        uint256 usdtIn,
        uint256 bnbOut,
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
    event RelayerUpdated(address oldAddress, address newAddress);

    modifier onlyRelayer() {
        require(msg.sender == relayer || msg.sender == owner(), "Not authorized");
        _;
    }

    constructor(address _relayer) Ownable(msg.sender) {
        require(_relayer != address(0), "Invalid relayer address");
        relayer = _relayer;
    }

    /**
     * @dev Execute swap from USDT to BNB and deliver to recipient
     * Called after receiving bridged USDT from cBridge
     * @param recipient Address to receive BNB
     * @param amountIn Amount of USDT to swap (in wei, 18 decimals)
     * @param amountOutMin Minimum BNB to receive (slippage protection)
     * @param orderId Order ID for tracking
     */
    function swapUsdtToBnb(
        address recipient,
        uint256 amountIn,
        uint256 amountOutMin,
        bytes32 orderId
    ) external onlyRelayer nonReentrant returns (uint256 bnbOut) {
        require(recipient != address(0), "Invalid recipient");
        require(amountIn >= minSwapAmount, "Amount too small");
        
        // Check contract has enough USDT
        uint256 usdtBalance = IERC20(USDT).balanceOf(address(this));
        require(usdtBalance >= amountIn, "Insufficient USDT balance");
        
        // Approve PancakeSwap Router
        IERC20(USDT).safeApprove(PANCAKE_ROUTER, amountIn);
        
        // Execute swap via PancakeSwap V3
        bnbOut = _executeSwap(amountIn, amountOutMin);
        
        // Check slippage
        require(bnbOut >= amountOutMin, "Slippage too high");
        
        // Unwrap WBNB to BNB
        IWBNB(WBNB).withdraw(bnbOut);
        
        // Send BNB to recipient
        (bool success, ) = recipient.call{value: bnbOut}("");
        require(success, "BNB transfer failed");
        
        emit SwapUsdtToBnb(recipient, amountIn, bnbOut, orderId);
        
        return bnbOut;
    }

    /**
     * @dev Deliver USDT directly without swap (if user wants USDT on BSC)
     */
    function deliverDirect(
        address recipient,
        uint256 amount,
        bytes32 orderId
    ) external onlyRelayer nonReentrant {
        require(recipient != address(0), "Invalid recipient");
        require(amount > 0, "Amount must be positive");
        
        uint256 balance = IERC20(USDT).balanceOf(address(this));
        require(balance >= amount, "Insufficient balance");
        
        IERC20(USDT).safeTransfer(recipient, amount);
        
        emit TokensDelivered(recipient, USDT, amount, orderId);
    }

    /**
     * @dev Internal function to execute PancakeSwap V3 swap
     */
    function _executeSwap(
        uint256 amountIn,
        uint256 amountOutMin
    ) internal returns (uint256 amountOut) {
        // PancakeSwap V3 ExactInputSingle parameters
        IPancakeRouter.ExactInputSingleParams memory params = IPancakeRouter.ExactInputSingleParams({
            tokenIn: USDT,
            tokenOut: WBNB,
            fee: 500, // 0.05% pool fee (most liquid for stablecoins)
            recipient: address(this),
            deadline: block.timestamp + 300, // 5 minute deadline
            amountIn: amountIn,
            amountOutMinimum: amountOutMin,
            sqrtPriceLimitX96: 0
        });
        
        amountOut = IPancakeRouter(PANCAKE_ROUTER).exactInputSingle(params);
        
        return amountOut;
    }

    /**
     * @dev Calculate minimum output with slippage
     */
    function calculateMinOutput(uint256 amountIn, uint256 currentPrice) public view returns (uint256) {
        // currentPrice is USDT per BNB (e.g., 600 USDT = 1 BNB)
        uint256 expectedOutput = (amountIn * 1e18) / currentPrice;
        return expectedOutput * (10000 - slippageTolerance) / 10000;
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
            require(success, "BNB transfer failed");
        } else {
            IERC20(token).safeTransfer(owner(), amount);
        }
    }

    /**
     * @dev Receive BNB for unwrapping WBNB
     */
    receive() external payable {}
}

// PancakeSwap V3 Router Interface
interface IPancakeRouter {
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

// WBNB Interface
interface IWBNB {
    function deposit() external payable;
    function withdraw(uint256 wad) external;
    function balanceOf(address account) external view returns (uint256);
}

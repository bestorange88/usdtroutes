// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";

/**
 * @title TronRouter
 * @notice Router contract for cross-chain swaps from TRON to EVM chains
 * @dev Handles platform fee collection and cBridge cross-chain transfers
 */
contract TronRouter is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // Platform fee configuration
    uint256 public constant PLATFORM_FEE_DENOMINATOR = 10000;
    uint256 public platformFeeRate = 300; // 3% = 300/10000
    address public platformFeeAddress;
    
    // Bridge fee (0.3%)
    uint256 public bridgeFeeRate = 30; // 0.3% = 30/10000

    // Supported tokens
    IERC20 public immutable usdt;
    
    // cBridge contract address
    address public cBridgeAddress;
    
    // Minimum and maximum transfer amounts
    uint256 public minTransferAmount = 10 * 1e6; // 10 USDT (6 decimals)
    uint256 public maxTransferAmount = 100000 * 1e6; // 100,000 USDT

    // Supported destination chains (cBridge chain IDs)
    mapping(uint64 => bool) public supportedChains;
    
    // Order tracking
    struct Order {
        address user;
        uint256 amount;
        uint256 platformFee;
        uint256 bridgeFee;
        uint256 netAmount;
        uint64 dstChainId;
        address dstAddress;
        uint64 nonce;
        bool executed;
        uint256 timestamp;
    }
    
    mapping(bytes32 => Order) public orders;
    mapping(address => bytes32[]) public userOrders;
    
    // Events
    event PlatformFeeCollected(address indexed user, uint256 amount, address feeAddress);
    event CrossChainTransferInitiated(
        bytes32 indexed orderId,
        address indexed user,
        uint256 amount,
        uint256 netAmount,
        uint64 dstChainId,
        address dstAddress,
        uint64 nonce
    );
    event OrderCompleted(bytes32 indexed orderId, bytes32 cBridgeTransferId);
    event PlatformFeeRateUpdated(uint256 oldRate, uint256 newRate);
    event PlatformFeeAddressUpdated(address oldAddress, address newAddress);
    event CBridgeAddressUpdated(address oldAddress, address newAddress);
    event ChainSupportUpdated(uint64 chainId, bool supported);

    // Errors
    error InvalidAmount();
    error UnsupportedChain();
    error InvalidAddress();
    error TransferFailed();
    error OrderAlreadyExists();
    error InsufficientAllowance();

    constructor(
        address _usdt,
        address _platformFeeAddress,
        address _cBridgeAddress
    ) {
        require(_usdt != address(0), "Invalid USDT address");
        require(_platformFeeAddress != address(0), "Invalid fee address");
        require(_cBridgeAddress != address(0), "Invalid cBridge address");
        
        usdt = IERC20(_usdt);
        platformFeeAddress = _platformFeeAddress;
        cBridgeAddress = _cBridgeAddress;
        
        // Initialize supported chains
        supportedChains[1] = true;     // Ethereum Mainnet
        supportedChains[56] = true;    // BSC Mainnet
        supportedChains[137] = true;   // Polygon
        supportedChains[42161] = true; // Arbitrum
        supportedChains[10] = true;    // Optimism
    }

    /**
     * @notice Initiate a cross-chain transfer with platform fee deduction
     * @param amount Total USDT amount to transfer
     * @param dstChainId Destination chain ID (cBridge chain ID)
     * @param dstAddress Destination address on target chain
     * @param nonce Unique nonce for this transfer
     */
    function initiateTransfer(
        uint256 amount,
        uint64 dstChainId,
        address dstAddress,
        uint64 nonce
    ) external nonReentrant whenNotPaused returns (bytes32 orderId) {
        // Validations
        if (amount < minTransferAmount || amount > maxTransferAmount) {
            revert InvalidAmount();
        }
        if (!supportedChains[dstChainId]) {
            revert UnsupportedChain();
        }
        if (dstAddress == address(0)) {
            revert InvalidAddress();
        }

        // Generate unique order ID
        orderId = keccak256(abi.encodePacked(msg.sender, amount, dstChainId, dstAddress, nonce, block.timestamp));
        
        if (orders[orderId].timestamp != 0) {
            revert OrderAlreadyExists();
        }

        // Calculate fees
        uint256 platformFee = (amount * platformFeeRate) / PLATFORM_FEE_DENOMINATOR;
        uint256 bridgeFee = (amount * bridgeFeeRate) / PLATFORM_FEE_DENOMINATOR;
        uint256 netAmount = amount - platformFee - bridgeFee;

        // Check allowance
        if (usdt.allowance(msg.sender, address(this)) < amount) {
            revert InsufficientAllowance();
        }

        // Transfer USDT from user to this contract
        usdt.safeTransferFrom(msg.sender, address(this), amount);

        // Transfer platform fee to platform address
        usdt.safeTransfer(platformFeeAddress, platformFee);
        emit PlatformFeeCollected(msg.sender, platformFee, platformFeeAddress);

        // Store order
        orders[orderId] = Order({
            user: msg.sender,
            amount: amount,
            platformFee: platformFee,
            bridgeFee: bridgeFee,
            netAmount: netAmount,
            dstChainId: dstChainId,
            dstAddress: dstAddress,
            nonce: nonce,
            executed: false,
            timestamp: block.timestamp
        });
        
        userOrders[msg.sender].push(orderId);

        emit CrossChainTransferInitiated(
            orderId,
            msg.sender,
            amount,
            netAmount,
            dstChainId,
            dstAddress,
            nonce
        );

        return orderId;
    }

    /**
     * @notice Execute cross-chain transfer via cBridge
     * @param orderId The order ID to execute
     * @param maxSlippage Maximum slippage tolerance (in basis points)
     */
    function executeCBridgeTransfer(
        bytes32 orderId,
        uint32 maxSlippage
    ) external nonReentrant whenNotPaused {
        Order storage order = orders[orderId];
        require(order.timestamp != 0, "Order does not exist");
        require(!order.executed, "Order already executed");
        require(order.user == msg.sender || msg.sender == owner(), "Unauthorized");

        // Mark as executed
        order.executed = true;

        // Approve cBridge to spend tokens
        usdt.safeApprove(cBridgeAddress, order.netAmount);

        // Call cBridge send function
        // Interface: send(address _receiver, address _token, uint256 _amount, uint64 _dstChainId, uint64 _nonce, uint32 _maxSlippage)
        (bool success, bytes memory data) = cBridgeAddress.call(
            abi.encodeWithSignature(
                "send(address,address,uint256,uint64,uint64,uint32)",
                order.dstAddress,
                address(usdt),
                order.netAmount,
                order.dstChainId,
                order.nonce,
                maxSlippage
            )
        );
        
        if (!success) {
            // Revert execution status if failed
            order.executed = false;
            revert TransferFailed();
        }

        // Decode transfer ID from return data if available
        bytes32 transferId = data.length >= 32 ? abi.decode(data, (bytes32)) : bytes32(0);
        
        emit OrderCompleted(orderId, transferId);
    }

    /**
     * @notice Get order details
     */
    function getOrder(bytes32 orderId) external view returns (Order memory) {
        return orders[orderId];
    }

    /**
     * @notice Get user's order history
     */
    function getUserOrders(address user) external view returns (bytes32[] memory) {
        return userOrders[user];
    }

    /**
     * @notice Calculate fees for a given amount
     */
    function calculateFees(uint256 amount) external view returns (
        uint256 platformFee,
        uint256 bridgeFee,
        uint256 totalFee,
        uint256 netAmount
    ) {
        platformFee = (amount * platformFeeRate) / PLATFORM_FEE_DENOMINATOR;
        bridgeFee = (amount * bridgeFeeRate) / PLATFORM_FEE_DENOMINATOR;
        totalFee = platformFee + bridgeFee;
        netAmount = amount - totalFee;
    }

    // Admin functions
    
    function updatePlatformFeeRate(uint256 newRate) external onlyOwner {
        require(newRate <= 1000, "Fee too high"); // Max 10%
        emit PlatformFeeRateUpdated(platformFeeRate, newRate);
        platformFeeRate = newRate;
    }

    function updatePlatformFeeAddress(address newAddress) external onlyOwner {
        require(newAddress != address(0), "Invalid address");
        emit PlatformFeeAddressUpdated(platformFeeAddress, newAddress);
        platformFeeAddress = newAddress;
    }

    function updateCBridgeAddress(address newAddress) external onlyOwner {
        require(newAddress != address(0), "Invalid address");
        emit CBridgeAddressUpdated(cBridgeAddress, newAddress);
        cBridgeAddress = newAddress;
    }

    function setChainSupport(uint64 chainId, bool supported) external onlyOwner {
        supportedChains[chainId] = supported;
        emit ChainSupportUpdated(chainId, supported);
    }

    function setTransferLimits(uint256 _min, uint256 _max) external onlyOwner {
        require(_min < _max, "Invalid limits");
        minTransferAmount = _min;
        maxTransferAmount = _max;
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Emergency withdraw stuck tokens
     */
    function emergencyWithdraw(address token, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(owner(), amount);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title BnbRouter
 * @dev Router contract for receiving bridged assets on BSC
 * Handles direct USDT delivery (no swap needed for BSC route)
 */
contract BnbRouter is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // Token addresses on BSC
    address public constant USDT = 0x55d398326f99059fF775485246999027B3197955; // BEP20 USDT
    address public constant BUSD = 0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56; // BUSD
    
    // PancakeSwap V3 Router (for future swap support)
    address public constant PANCAKE_ROUTER = 0x13f4EA83D0bd40E75C8222255bc855a974568Dd4;
    
    // cBridge contract
    address public cBridgeContract;
    
    // Authorized relayers
    mapping(address => bool) public authorizedRelayers;
    
    // Events
    event TokensDelivered(
        address indexed recipient,
        address token,
        uint256 amount,
        bytes32 orderId
    );
    
    event RelayerUpdated(address indexed relayer, bool authorized);
    event CBridgeContractUpdated(address oldAddress, address newAddress);

    constructor(address _cBridgeContract) Ownable(msg.sender) {
        require(_cBridgeContract != address(0), "Invalid cBridge address");
        cBridgeContract = _cBridgeContract;
        
        // Authorize owner as relayer by default
        authorizedRelayers[msg.sender] = true;
    }

    modifier onlyAuthorized() {
        require(
            authorizedRelayers[msg.sender] || msg.sender == cBridgeContract || msg.sender == owner(),
            "Not authorized"
        );
        _;
    }

    /**
     * @dev Deliver USDT directly to recipient
     * Called after receiving bridged USDT from cBridge
     */
    function deliverUSDT(
        address recipient,
        uint256 amount,
        bytes32 orderId
    ) external nonReentrant onlyAuthorized {
        require(recipient != address(0), "Invalid recipient");
        require(amount > 0, "Amount must be positive");
        
        // Transfer USDT from caller
        IERC20(USDT).safeTransferFrom(msg.sender, address(this), amount);
        
        // Deliver to recipient
        IERC20(USDT).safeTransfer(recipient, amount);
        
        emit TokensDelivered(recipient, USDT, amount, orderId);
    }

    /**
     * @dev Batch deliver to multiple recipients
     * Gas efficient for processing multiple orders
     */
    function batchDeliver(
        address[] calldata recipients,
        uint256[] calldata amounts,
        bytes32[] calldata orderIds
    ) external nonReentrant onlyAuthorized {
        require(
            recipients.length == amounts.length && amounts.length == orderIds.length,
            "Array length mismatch"
        );
        require(recipients.length <= 50, "Batch too large");
        
        uint256 totalAmount = 0;
        for (uint256 i = 0; i < amounts.length; i++) {
            totalAmount += amounts[i];
        }
        
        // Transfer total amount from caller
        IERC20(USDT).safeTransferFrom(msg.sender, address(this), totalAmount);
        
        // Deliver to each recipient
        for (uint256 i = 0; i < recipients.length; i++) {
            require(recipients[i] != address(0), "Invalid recipient");
            IERC20(USDT).safeTransfer(recipients[i], amounts[i]);
            emit TokensDelivered(recipients[i], USDT, amounts[i], orderIds[i]);
        }
    }

    /**
     * @dev Deliver any supported token
     */
    function deliverToken(
        address token,
        address recipient,
        uint256 amount,
        bytes32 orderId
    ) external nonReentrant onlyAuthorized {
        require(recipient != address(0), "Invalid recipient");
        require(amount > 0, "Amount must be positive");
        require(token == USDT || token == BUSD, "Unsupported token");
        
        // Transfer tokens from caller
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        
        // Deliver to recipient
        IERC20(token).safeTransfer(recipient, amount);
        
        emit TokensDelivered(recipient, token, amount, orderId);
    }

    /**
     * @dev Add or remove authorized relayer
     */
    function setRelayer(address relayer, bool authorized) external onlyOwner {
        require(relayer != address(0), "Invalid relayer");
        authorizedRelayers[relayer] = authorized;
        emit RelayerUpdated(relayer, authorized);
    }

    /**
     * @dev Update cBridge contract address
     */
    function setCBridgeContract(address _cBridgeContract) external onlyOwner {
        require(_cBridgeContract != address(0), "Invalid address");
        emit CBridgeContractUpdated(cBridgeContract, _cBridgeContract);
        cBridgeContract = _cBridgeContract;
    }

    /**
     * @dev Emergency withdraw stuck tokens
     */
    function emergencyWithdraw(address token, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(owner(), amount);
    }

    /**
     * @dev Withdraw BNB (gas refunds)
     */
    function withdrawBNB() external onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }

    /**
     * @dev Receive BNB for gas
     */
    receive() external payable {}
}

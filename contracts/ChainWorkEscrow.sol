// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title ChainWorkEscrow
 * @notice Trustless escrow contract for the ChainWork freelance platform.
 *         Project owners fund tasks; freelancers accept and complete them;
 *         owners release payment or request revisions.
 */
contract ChainWorkEscrow {

    enum TaskStatus { Open, InProgress, UnderReview, Completed, Cancelled }

    struct Task {
        uint256 id;
        address payable owner;
        address payable freelancer;
        uint256 amount;          // wei locked in escrow
        TaskStatus status;
        string metadataURI;      // IPFS hash pointing to task details JSON
        uint256 createdAt;
    }

    uint256 public taskCount;
    mapping(uint256 => Task) public tasks;

    address public admin;
    uint256 public platformFee = 25; // 2.5% (basis points / 1000)

    // ── Events ──────────────────────────────────────────────────────────────
    event TaskCreated(uint256 indexed taskId, address indexed owner, uint256 amount, string metadataURI);
    event TaskAccepted(uint256 indexed taskId, address indexed freelancer);
    event WorkSubmitted(uint256 indexed taskId);
    event PaymentReleased(uint256 indexed taskId, address indexed freelancer, uint256 amount);
    event RevisionRequested(uint256 indexed taskId);
    event TaskCancelled(uint256 indexed taskId);

    // ── Modifiers ────────────────────────────────────────────────────────────
    modifier onlyTaskOwner(uint256 taskId) {
        require(msg.sender == tasks[taskId].owner, "Not task owner");
        _;
    }

    modifier onlyFreelancer(uint256 taskId) {
        require(msg.sender == tasks[taskId].freelancer, "Not assigned freelancer");
        _;
    }

    modifier onlyAdmin() {
        require(msg.sender == admin, "Not admin");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    // ── Core Functions ───────────────────────────────────────────────────────

    /**
     * @notice Create a new task and lock ETH in escrow.
     * @param metadataURI IPFS URI with task title, description, deadline, etc.
     */
    function createTask(string calldata metadataURI) external payable returns (uint256) {
        require(msg.value > 0, "Must fund escrow with ETH");

        taskCount++;
        tasks[taskCount] = Task({
            id: taskCount,
            owner: payable(msg.sender),
            freelancer: payable(address(0)),
            amount: msg.value,
            status: TaskStatus.Open,
            metadataURI: metadataURI,
            createdAt: block.timestamp
        });

        emit TaskCreated(taskCount, msg.sender, msg.value, metadataURI);
        return taskCount;
    }

    /**
     * @notice Freelancer accepts an open task.
     */
    function acceptTask(uint256 taskId) external {
        Task storage task = tasks[taskId];
        require(task.status == TaskStatus.Open, "Task is not open");
        require(msg.sender != task.owner, "Owner cannot be freelancer");

        task.freelancer = payable(msg.sender);
        task.status = TaskStatus.InProgress;

        emit TaskAccepted(taskId, msg.sender);
    }

    /**
     * @notice Freelancer submits work for review.
     */
    function submitWork(uint256 taskId) external onlyFreelancer(taskId) {
        Task storage task = tasks[taskId];
        require(task.status == TaskStatus.InProgress, "Task not in progress");

        task.status = TaskStatus.UnderReview;
        emit WorkSubmitted(taskId);
    }

    /**
     * @notice Owner approves work and releases escrowed ETH to freelancer.
     */
    function releasePayment(uint256 taskId) external onlyTaskOwner(taskId) {
        Task storage task = tasks[taskId];
        require(task.status == TaskStatus.UnderReview, "Work not submitted yet");

        task.status = TaskStatus.Completed;

        uint256 fee = (task.amount * platformFee) / 1000;
        uint256 payout = task.amount - fee;
        task.amount = 0;

        task.freelancer.transfer(payout);
        payable(admin).transfer(fee);

        emit PaymentReleased(taskId, task.freelancer, payout);
    }

    /**
     * @notice Owner requests a revision — task goes back to InProgress.
     */
    function requestRevision(uint256 taskId) external onlyTaskOwner(taskId) {
        Task storage task = tasks[taskId];
        require(task.status == TaskStatus.UnderReview, "Work not submitted yet");

        task.status = TaskStatus.InProgress;
        emit RevisionRequested(taskId);
    }

    /**
     * @notice Owner cancels an open task and gets refund (only if no freelancer yet).
     */
    function cancelTask(uint256 taskId) external onlyTaskOwner(taskId) {
        Task storage task = tasks[taskId];
        require(task.status == TaskStatus.Open, "Can only cancel open tasks");

        task.status = TaskStatus.Cancelled;
        uint256 refund = task.amount;
        task.amount = 0;

        task.owner.transfer(refund);
        emit TaskCancelled(taskId);
    }

    /**
     * @notice Admin can update platform fee (max 10%).
     */
    function setPlatformFee(uint256 newFee) external onlyAdmin {
        require(newFee <= 100, "Fee too high"); // max 10%
        platformFee = newFee;
    }

    /**
     * @notice Get full task details.
     */
    function getTask(uint256 taskId) external view returns (Task memory) {
        return tasks[taskId];
    }
}

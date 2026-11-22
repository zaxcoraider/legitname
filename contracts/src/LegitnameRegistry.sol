// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Ownable, Ownable2Step } from "@openzeppelin/contracts/access/Ownable2Step.sol";
import { IAgentID } from "./interfaces/IAgentID.sol";

/**
 * @title LegitnameRegistry
 * @notice Lets every Agent ID holder (`name.ai`) prove which online accounts are theirs, publish
 *         a few records, and raise a public "compromised" (panic) flag that anyone, any app, or
 *         any AI agent can check.
 *
 * Two ways to use it:
 *  1. Phone users (Binance AI Pro, no contract calls possible): send a tiny, exact BNB amount to
 *     this contract. `receive()` reads the amount as a command:
 *        - PANIC_CODE  -> set the panic flag immediately
 *        - CLEAR_CODE  -> request clearing the flag (takes effect after CLEAR_DELAY)
 *        - other small amount -> a "Ping": a one-time proof code for a verification session
 *     The BNB is sent straight back in the same transaction. Only gas is spent.
 *  2. Developers / AI agents (Developer Mode, `baw contract-call`): call the holder functions.
 *
 * Trust model (also in the README):
 *  - Only the address holding an Agent ID can ping, panic, clear, remove its links, or set its
 *    records. That side needs no trust in us.
 *  - Linking an off-chain account (Telegram, GitHub, website, X) to a holder is written by the
 *    `verifier` (legitname's backend) only after the holder's Ping AND the account-side proof
 *    both match the same session. Holders can remove any of their links at any time.
 *  - On-chain we store only a hash of each account (`linkKey`), never the plain account text.
 *
 * Owner powers (complete list): change the verifier (two-step ownership), pause/unpause
 * verifier writes. The owner CANNOT move funds (there is no withdraw function), cannot change or
 * clear anyone's panic flag, and cannot write links or records itself.
 */
contract LegitnameRegistry is Ownable2Step {
    // ============ Constants ============

    /// @notice Largest amount `receive()` accepts. Bigger sends revert, so a mistake costs nothing.
    uint256 public constant MAX_PING = 0.001 ether;

    /// @notice Send exactly this to raise the panic flag ("my wallet/agent may be compromised").
    uint256 public constant PANIC_CODE = 0.000666 ether;

    /// @notice Send exactly this to request clearing the panic flag.
    uint256 public constant CLEAR_CODE = 0.000222 ether;

    /// @notice Delay before a clear request takes effect, so a thief can't silently undo a panic.
    uint64 public constant CLEAR_DELAY = 72 hours;

    /// @notice Max length of a record value, in bytes.
    uint256 public constant MAX_RECORD_LENGTH = 256;

    // ============ Immutables ============

    /// @notice The Agent ID registry (soulbound `.ai` names).
    IAgentID public immutable agentId;

    // ============ State ============

    /// @notice legitname's backend key, the only address that may write account links.
    address public verifier;

    /// @notice When true, the verifier can't write (emergency brake). Holder actions still work.
    bool public verifierPaused;

    /// @notice Which holder an account belongs to. linkKey = keccak256("<platform>:<accountId>").
    mapping(bytes32 linkKey => address holder) public holderOfLink;

    /// @notice When a holder raised the panic flag (0 = never).
    mapping(address holder => uint64 timestamp) public panicSince;

    /// @notice When a pending clear takes effect (0 = no clear requested).
    mapping(address holder => uint64 timestamp) public clearAt;

    /// @notice Free-form records, e.g. keccak256("addr:solana") -> "7xKX...". Holder-set.
    mapping(address holder => mapping(bytes32 key => string value)) internal _records;

    mapping(address holder => bytes32[] keys) internal _links;
    mapping(bytes32 linkKey => uint256 indexPlusOne) internal _linkIndex;

    // ============ Events ============

    /// @notice A holder sent a proof-code amount. The verifier matches `amount` to a session.
    event Ping(address indexed holder, string handle, uint256 amount);

    event PanicSet(address indexed holder, string handle);
    event PanicClearRequested(address indexed holder, string handle, uint64 clearAt);

    event LinkSet(address indexed holder, bytes32 indexed linkKey, bytes32 proofRef);
    event LinkRemoved(address indexed holder, bytes32 indexed linkKey, bool byHolder);

    event RecordSet(address indexed holder, bytes32 indexed key, string value);

    event VerifierChanged(address indexed previous, address indexed current);
    event VerifierPausedSet(bool paused);

    /// @notice The refund in `receive()` failed (e.g. the sender can't accept BNB). Funds stay here.
    event RefundFailed(address indexed holder, uint256 amount);

    // ============ Errors ============

    error NotAgentIdHolder(address account);
    error NotVerifier();
    error VerifierIsPaused();
    error AmountTooLarge(uint256 amount);
    error ZeroAmount();
    error NotPanicked();
    error ClearAlreadyPending(uint64 clearAt);
    error NotYourLink(bytes32 linkKey);
    error LinkNotFound(bytes32 linkKey);
    error RecordTooLong(uint256 length);
    error ZeroAddress();

    // ============ Modifiers ============

    modifier onlyVerifier() {
        if (msg.sender != verifier) revert NotVerifier();
        if (verifierPaused) revert VerifierIsPaused();
        _;
    }

    // ============ Constructor ============

    /**
     * @param _agentId The Agent ID registry address.
     * @param _verifier legitname's backend key.
     * @param _owner The admin (can only change the verifier and pause it).
     */
    constructor(address _agentId, address _verifier, address _owner) Ownable(_owner) {
        if (_agentId == address(0) || _verifier == address(0)) revert ZeroAddress();
        agentId = IAgentID(_agentId);
        verifier = _verifier;
        emit VerifierChanged(address(0), _verifier);
    }

    // ============ Phone path ============

    /**
     * @notice A plain BNB send from an Agent ID holder. The amount is the command (see top).
     *         The amount is refunded in the same transaction.
     * @dev Non-holders and amounts above MAX_PING revert, so their BNB never leaves their wallet.
     */
    receive() external payable {
        if (msg.value == 0) revert ZeroAmount();
        if (msg.value > MAX_PING) revert AmountTooLarge(msg.value);
        string memory handle = _requireHolder(msg.sender);

        if (msg.value == PANIC_CODE) {
            _setPanic(msg.sender, handle);
        } else if (msg.value == CLEAR_CODE) {
            _requestClear(msg.sender, handle);
        } else {
            emit Ping(msg.sender, handle, msg.value);
        }

        // Refund last (all state is already written). If it fails, keep the dust; never revert,
        // so a panic can't be blocked by a wallet that refuses BNB.
        (bool ok,) = msg.sender.call{ value: msg.value }("");
        if (!ok) emit RefundFailed(msg.sender, msg.value);
    }

    // ============ Holder functions (Developer Mode / agents) ============

    /// @notice Raise your panic flag.
    function setPanic() external {
        _setPanic(msg.sender, _requireHolder(msg.sender));
    }

    /// @notice Request clearing your panic flag. It clears after CLEAR_DELAY.
    function requestClear() external {
        _requestClear(msg.sender, _requireHolder(msg.sender));
    }

    /// @notice Remove one of your account links.
    function removeMyLink(bytes32 linkKey) external {
        if (holderOfLink[linkKey] != msg.sender) revert NotYourLink(linkKey);
        _removeLink(linkKey, true);
    }

    /// @notice Set (or clear, with "") one of your records.
    function setRecord(bytes32 key, string calldata value) external {
        _requireHolder(msg.sender);
        _setRecord(msg.sender, key, value);
    }

    // ============ Verifier functions ============

    /**
     * @notice Link an account to a holder after both sides of a session were proven.
     * @param holder The Agent ID holder who sent the session's Ping.
     * @param linkKey keccak256("<platform>:<accountId>"), see `computeLinkKey`.
     * @param proofRef The Ping transaction hash (lets anyone audit the holder side).
     * @dev If the account was linked to another holder, it moves (the newer proof wins).
     */
    function setLink(address holder, bytes32 linkKey, bytes32 proofRef) external onlyVerifier {
        _requireHolder(holder);
        address current = holderOfLink[linkKey];
        if (current == holder) {
            emit LinkSet(holder, linkKey, proofRef);
            return;
        }
        if (current != address(0)) _removeLink(linkKey, false);

        holderOfLink[linkKey] = holder;
        _links[holder].push(linkKey);
        _linkIndex[linkKey] = _links[holder].length;
        emit LinkSet(holder, linkKey, proofRef);
    }

    /// @notice Remove a link whose proof is gone (e.g. the DNS record or gist was deleted).
    function removeLink(bytes32 linkKey) external onlyVerifier {
        if (holderOfLink[linkKey] == address(0)) revert LinkNotFound(linkKey);
        _removeLink(linkKey, false);
    }

    /// @notice Set a record for a holder who asked for it in a Ping-proven session (phone path).
    function setRecordFor(address holder, bytes32 key, string calldata value)
        external
        onlyVerifier
    {
        _requireHolder(holder);
        _setRecord(holder, key, value);
    }

    // ============ Owner functions ============

    /// @notice Replace the verifier key (e.g. if it leaks).
    function setVerifier(address newVerifier) external onlyOwner {
        if (newVerifier == address(0)) revert ZeroAddress();
        emit VerifierChanged(verifier, newVerifier);
        verifier = newVerifier;
    }

    /// @notice Emergency brake on verifier writes. Holder actions are never paused.
    function setVerifierPaused(bool paused) external onlyOwner {
        verifierPaused = paused;
        emit VerifierPausedSet(paused);
    }

    // ============ Views ============

    /// @notice True while `holder`'s panic flag is up.
    function isPanicked(address holder) public view returns (bool) {
        if (panicSince[holder] == 0) return false;
        uint64 c = clearAt[holder];
        return c == 0 || block.timestamp < c;
    }

    /// @notice All link keys of a holder.
    function linksOf(address holder) external view returns (bytes32[] memory) {
        return _links[holder];
    }

    /// @notice One record of a holder.
    function record(address holder, bytes32 key) external view returns (string memory) {
        return _records[holder][key];
    }

    /// @notice One-call status for a name: who holds it, panic state, number of links.
    function statusOfHandle(string calldata handle)
        external
        view
        returns (address holder, bool panicked, uint256 linkCount)
    {
        holder = agentId.ownerOfHandle(handle);
        if (holder != address(0)) {
            panicked = isPanicked(holder);
            linkCount = _links[holder].length;
        }
    }

    /// @notice How link keys are built: keccak256("<platform>:<accountId>"), both lowercase,
    ///         e.g. "telegram:123456789", "github:bob-dev", "web:bob.com", "x:bob".
    function computeLinkKey(string calldata platform, string calldata accountId)
        external
        pure
        returns (bytes32)
    {
        // Platforms are a fixed set of lowercase words without ":", so the join is unambiguous.
        return keccak256(bytes(string.concat(platform, ":", accountId)));
    }

    // ============ Internal ============

    function _requireHolder(address account) internal view returns (string memory handle) {
        handle = agentId.handleOf(account);
        if (bytes(handle).length == 0) revert NotAgentIdHolder(account);
    }

    function _setPanic(address holder, string memory handle) internal {
        panicSince[holder] = uint64(block.timestamp);
        clearAt[holder] = 0; // a new panic cancels any pending clear
        emit PanicSet(holder, handle);
    }

    function _requestClear(address holder, string memory handle) internal {
        if (!isPanicked(holder)) revert NotPanicked();
        if (clearAt[holder] != 0) revert ClearAlreadyPending(clearAt[holder]);
        uint64 at = uint64(block.timestamp) + CLEAR_DELAY;
        clearAt[holder] = at;
        emit PanicClearRequested(holder, handle, at);
    }

    function _removeLink(bytes32 linkKey, bool byHolder) internal {
        address holder = holderOfLink[linkKey];
        bytes32[] storage list = _links[holder];
        uint256 idx = _linkIndex[linkKey] - 1;
        uint256 last = list.length - 1;
        if (idx != last) {
            bytes32 moved = list[last];
            list[idx] = moved;
            _linkIndex[moved] = idx + 1;
        }
        list.pop();
        delete _linkIndex[linkKey];
        delete holderOfLink[linkKey];
        emit LinkRemoved(holder, linkKey, byHolder);
    }

    function _setRecord(address holder, bytes32 key, string calldata value) internal {
        if (bytes(value).length > MAX_RECORD_LENGTH) revert RecordTooLong(bytes(value).length);
        _records[holder][key] = value;
        emit RecordSet(holder, key, value);
    }
}

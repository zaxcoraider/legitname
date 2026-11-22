// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice The read functions of the Agent ID registry (SPACE ID `HandleRegistry`) on BNB Chain,
///         `0x60b9262456de011f7d15a54cdd8c48baaa8b022f`. Agent IDs are soulbound: one per address.
interface IAgentID {
    /// @notice > 0 when `owner` holds an Agent ID.
    function balanceOf(address owner) external view returns (uint256);

    /// @notice The handle (without ".ai") held by `owner`, or "" if none.
    function handleOf(address owner) external view returns (string memory);

    /// @notice The address holding `handle`, or address(0) if unclaimed.
    function ownerOfHandle(string calldata handle) external view returns (address);
}

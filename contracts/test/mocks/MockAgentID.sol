// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { IAgentID } from "../../src/interfaces/IAgentID.sol";

contract MockAgentID is IAgentID {
    mapping(address => string) internal _handleOf;
    mapping(bytes32 => address) internal _ownerOf;

    function claim(address owner, string calldata handle) external {
        _handleOf[owner] = handle;
        _ownerOf[keccak256(bytes(handle))] = owner;
    }

    function balanceOf(address owner) external view returns (uint256) {
        return bytes(_handleOf[owner]).length > 0 ? 1 : 0;
    }

    function handleOf(address owner) external view returns (string memory) {
        return _handleOf[owner];
    }

    function ownerOfHandle(string calldata handle) external view returns (address) {
        return _ownerOf[keccak256(bytes(handle))];
    }
}

/// @dev A holder that is a contract and refuses BNB (to test the failed-refund path).
contract RefusingHolder {
    function send(address target, uint256 amount) external payable {
        (bool ok, bytes memory ret) = target.call{ value: amount }("");
        if (!ok) {
            assembly {
                revert(add(ret, 32), mload(ret))
            }
        }
    }
}

/// @dev A holder that tries to re-enter receive() during the refund.
contract ReenteringHolder {
    address public target;
    uint256 public reenterAmount;
    bool internal entered;

    function setup(address _target, uint256 _amount) external {
        target = _target;
        reenterAmount = _amount;
    }

    function send(uint256 amount) external payable {
        (bool ok,) = target.call{ value: amount }("");
        require(ok, "send failed");
    }

    receive() external payable {
        if (!entered) {
            entered = true;
            (bool ok,) = target.call{ value: reenterAmount }("");
            ok; // result ignored on purpose
        }
    }
}

// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test, console } from "forge-std/Test.sol";
import { LegitnameRegistry } from "../src/LegitnameRegistry.sol";
import { IAgentID } from "../src/interfaces/IAgentID.sol";

/// @notice Runs against a local copy of BSC mainnet and the real Agent ID registry.
///         Run with: BSC_RPC_URL=https://bsc-rpc.publicnode.com forge test --match-contract Fork -vv
///         Nothing is sent to the real chain.
contract LegitnameRegistryForkTest is Test {
    address internal constant AGENT_ID = 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F;
    /// @dev The real holder of legitname.ai (the project's own Agent ID).
    address internal constant LEGITNAME_HOLDER = 0xF8bC453AD7067f288814062d6d2bb17f4fF5936d;

    LegitnameRegistry internal reg;
    address internal verifier = makeAddr("verifier");

    function setUp() public {
        string memory rpc = vm.envOr("BSC_RPC_URL", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc);
        reg = new LegitnameRegistry(AGENT_ID, verifier, address(this));
        vm.deal(LEGITNAME_HOLDER, 1 ether);
    }

    function test_fork_realAgentIdLookups() public view {
        IAgentID aid = IAgentID(AGENT_ID);
        assertEq(aid.handleOf(LEGITNAME_HOLDER), "legitname");
        assertEq(aid.ownerOfHandle("legitname"), LEGITNAME_HOLDER);
        assertGt(aid.balanceOf(LEGITNAME_HOLDER), 0);
    }

    function test_fork_realHolderPingAndGas() public {
        vm.prank(LEGITNAME_HOLDER);
        uint256 g = gasleft();
        (bool ok,) = address(reg).call{ value: 0.000137 ether }("");
        uint256 used = g - gasleft();
        assertTrue(ok);
        console.log("ping receive() gas (excl. 21k base):", used);
    }

    function test_fork_realHolderPanicAndGas() public {
        uint256 panicCode = reg.PANIC_CODE();
        vm.prank(LEGITNAME_HOLDER);
        uint256 g = gasleft();
        (bool ok,) = address(reg).call{ value: panicCode }("");
        uint256 used = g - gasleft();
        assertTrue(ok);
        assertTrue(reg.isPanicked(LEGITNAME_HOLDER));
        console.log("panic receive() gas (excl. 21k base):", used);
    }

    function test_fork_realHolderClearAndGas() public {
        vm.startPrank(LEGITNAME_HOLDER);
        (bool ok,) = address(reg).call{ value: reg.PANIC_CODE() }("");
        assertTrue(ok);
        uint256 clearCode = reg.CLEAR_CODE();
        uint256 g = gasleft();
        (ok,) = address(reg).call{ value: clearCode }("");
        uint256 used = g - gasleft();
        vm.stopPrank();
        assertTrue(ok);
        console.log("clear receive() gas (excl. 21k base):", used);
    }

    function test_fork_nonHolderReverts() public {
        address nobody = makeAddr("nobody");
        vm.deal(nobody, 1 ether);
        vm.prank(nobody);
        (bool ok,) = address(reg).call{ value: 0.000137 ether }("");
        assertFalse(ok);
    }

    function test_fork_statusOfHandle() public {
        vm.prank(verifier);
        reg.setLink(LEGITNAME_HOLDER, keccak256("x:legitname_app"), bytes32(0));
        (address h, bool p, uint256 n) = reg.statusOfHandle("legitname");
        assertEq(h, LEGITNAME_HOLDER);
        assertFalse(p);
        assertEq(n, 1);
    }
}

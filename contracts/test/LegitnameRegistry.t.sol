// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { LegitnameRegistry } from "../src/LegitnameRegistry.sol";
import { MockAgentID, RefusingHolder, ReenteringHolder } from "./mocks/MockAgentID.sol";

contract LegitnameRegistryTest is Test {
    LegitnameRegistry internal reg;
    MockAgentID internal aid;

    address internal owner = makeAddr("owner");
    address internal verifier = makeAddr("verifier");
    address internal bob = makeAddr("bob");
    address internal alice = makeAddr("alice");
    address internal stranger = makeAddr("stranger"); // no Agent ID

    bytes32 internal constant TG_BOB = keccak256("telegram:111");
    bytes32 internal constant GH_BOB = keccak256("github:bob-dev");
    bytes32 internal constant WEB_BOB = keccak256("web:bob.com");
    bytes32 internal constant PROOF = bytes32(uint256(0xabc));

    uint256 internal constant CODE = 0.000137 ether;

    // Re-declared events for expectEmit
    event Ping(address indexed holder, string handle, uint256 amount);
    event PanicSet(address indexed holder, string handle);
    event PanicClearRequested(address indexed holder, string handle, uint64 clearAt);
    event LinkSet(address indexed holder, bytes32 indexed linkKey, bytes32 proofRef);
    event LinkRemoved(address indexed holder, bytes32 indexed linkKey, bool byHolder);
    event RecordSet(address indexed holder, bytes32 indexed key, string value);
    event RefundFailed(address indexed holder, uint256 amount);

    function setUp() public {
        aid = new MockAgentID();
        reg = new LegitnameRegistry(address(aid), verifier, owner);
        aid.claim(bob, "bob");
        aid.claim(alice, "alice");
        vm.deal(bob, 1 ether);
        vm.deal(alice, 1 ether);
        vm.deal(stranger, 1 ether);
    }

    function _send(address from, uint256 amount) internal returns (bool ok) {
        vm.prank(from);
        (ok,) = address(reg).call{ value: amount }("");
    }

    // ============ constructor ============

    function test_constructor_setsState() public view {
        assertEq(address(reg.agentId()), address(aid));
        assertEq(reg.verifier(), verifier);
        assertEq(reg.owner(), owner);
        assertFalse(reg.verifierPaused());
    }

    function test_constructor_revertsOnZero() public {
        vm.expectRevert(LegitnameRegistry.ZeroAddress.selector);
        new LegitnameRegistry(address(0), verifier, owner);
        vm.expectRevert(LegitnameRegistry.ZeroAddress.selector);
        new LegitnameRegistry(address(aid), address(0), owner);
    }

    // ============ receive(): ping ============

    function test_ping_emitsAndRefunds() public {
        uint256 before = bob.balance;
        vm.expectEmit(true, false, false, true, address(reg));
        emit Ping(bob, "bob", CODE);
        assertTrue(_send(bob, CODE));
        assertEq(bob.balance, before, "full refund");
        assertEq(address(reg).balance, 0, "contract keeps nothing");
    }

    function test_ping_revertsForNonHolder() public {
        uint256 before = stranger.balance;
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(LegitnameRegistry.NotAgentIdHolder.selector, stranger));
        (bool ok,) = address(reg).call{ value: CODE }("");
        ok;
        assertEq(stranger.balance, before);
    }

    function test_ping_revertsAboveMax() public {
        vm.prank(bob);
        vm.expectRevert(
            abi.encodeWithSelector(LegitnameRegistry.AmountTooLarge.selector, 0.0011 ether)
        );
        (bool ok,) = address(reg).call{ value: 0.0011 ether }("");
        ok;
    }

    function test_ping_atMaxWorks() public {
        assertTrue(_send(bob, reg.MAX_PING()));
    }

    function test_ping_revertsOnZero() public {
        vm.prank(bob);
        vm.expectRevert(LegitnameRegistry.ZeroAmount.selector);
        (bool ok,) = address(reg).call{ value: 0 }("");
        ok;
    }

    function test_ping_refundFailureKeepsDustAndDoesNotRevert() public {
        RefusingHolder r = new RefusingHolder();
        aid.claim(address(r), "refuser");
        vm.deal(address(r), 1 ether);
        vm.expectEmit(true, false, false, true, address(reg));
        emit RefundFailed(address(r), CODE);
        r.send(address(reg), CODE);
        assertEq(address(reg).balance, CODE);
    }

    function test_panic_worksEvenIfRefundFails() public {
        RefusingHolder r = new RefusingHolder();
        aid.claim(address(r), "refuser");
        vm.deal(address(r), 1 ether);
        r.send(address(reg), reg.PANIC_CODE());
        assertTrue(reg.isPanicked(address(r)));
    }

    function test_reentrancyDuringRefundIsHarmless() public {
        ReenteringHolder h = new ReenteringHolder();
        aid.claim(address(h), "reenter");
        vm.deal(address(h), 1 ether);
        // Re-entry can only act as the holder itself (msg.sender == holder), so it gains nothing
        // it couldn't do in a separate tx. Here it requests a clear: the 72h delay still applies.
        h.setup(address(reg), reg.CLEAR_CODE());
        h.send(reg.PANIC_CODE());
        assertTrue(reg.isPanicked(address(h)), "panic stands during the delay");
        assertEq(reg.clearAt(address(h)), block.timestamp + reg.CLEAR_DELAY());
        assertEq(address(reg).balance, 0, "both sends refunded");
    }

    // ============ panic ============

    function test_panic_viaSend() public {
        vm.expectEmit(true, false, false, true, address(reg));
        emit PanicSet(bob, "bob");
        assertTrue(_send(bob, reg.PANIC_CODE()));
        assertTrue(reg.isPanicked(bob));
        assertEq(reg.panicSince(bob), block.timestamp);
    }

    function test_panic_viaCall() public {
        vm.prank(bob);
        reg.setPanic();
        assertTrue(reg.isPanicked(bob));
    }

    function test_panic_nonHolderReverts() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(LegitnameRegistry.NotAgentIdHolder.selector, stranger));
        reg.setPanic();
    }

    function test_clear_takesDelay() public {
        _send(bob, reg.PANIC_CODE());
        uint64 expected = uint64(block.timestamp) + reg.CLEAR_DELAY();
        vm.expectEmit(true, false, false, true, address(reg));
        emit PanicClearRequested(bob, "bob", expected);
        assertTrue(_send(bob, reg.CLEAR_CODE()));

        assertTrue(reg.isPanicked(bob), "still panicked during delay");
        vm.warp(expected - 1);
        assertTrue(reg.isPanicked(bob));
        vm.warp(expected);
        assertFalse(reg.isPanicked(bob), "cleared after delay");
    }

    function test_clear_whenNotPanickedReverts() public {
        vm.prank(bob);
        vm.expectRevert(LegitnameRegistry.NotPanicked.selector);
        reg.requestClear();
        assertFalse(_send(bob, 0.000222 ether));
    }

    function test_clear_twiceReverts() public {
        vm.startPrank(bob);
        reg.setPanic();
        reg.requestClear();
        uint64 at = reg.clearAt(bob);
        vm.expectRevert(abi.encodeWithSelector(LegitnameRegistry.ClearAlreadyPending.selector, at));
        reg.requestClear();
        vm.stopPrank();
    }

    function test_rePanicCancelsPendingClear() public {
        vm.startPrank(bob);
        reg.setPanic();
        reg.requestClear(); // e.g. a thief with the wallet
        vm.warp(block.timestamp + 1 hours);
        reg.setPanic(); // the real owner re-panics
        vm.stopPrank();
        assertEq(reg.clearAt(bob), 0);
        vm.warp(block.timestamp + 100 days);
        assertTrue(reg.isPanicked(bob), "still panicked: clear was cancelled");
    }

    function test_panicAgainAfterClear() public {
        vm.startPrank(bob);
        reg.setPanic();
        reg.requestClear();
        vm.warp(block.timestamp + 72 hours);
        assertFalse(reg.isPanicked(bob));
        reg.setPanic();
        assertTrue(reg.isPanicked(bob));
        reg.requestClear(); // allowed again
        vm.stopPrank();
    }

    function test_neverPanicked() public view {
        assertFalse(reg.isPanicked(bob));
    }

    // ============ links ============

    function _link(address holder, bytes32 key) internal {
        vm.prank(verifier);
        reg.setLink(holder, key, PROOF);
    }

    function test_setLink() public {
        vm.expectEmit(true, true, false, true, address(reg));
        emit LinkSet(bob, TG_BOB, PROOF);
        _link(bob, TG_BOB);
        assertEq(reg.holderOfLink(TG_BOB), bob);
        bytes32[] memory l = reg.linksOf(bob);
        assertEq(l.length, 1);
        assertEq(l[0], TG_BOB);
    }

    function test_setLink_onlyVerifier() public {
        vm.prank(bob);
        vm.expectRevert(LegitnameRegistry.NotVerifier.selector);
        reg.setLink(bob, TG_BOB, PROOF);
        vm.prank(owner);
        vm.expectRevert(LegitnameRegistry.NotVerifier.selector);
        reg.setLink(bob, TG_BOB, PROOF);
    }

    function test_setLink_requiresHolder() public {
        vm.prank(verifier);
        vm.expectRevert(abi.encodeWithSelector(LegitnameRegistry.NotAgentIdHolder.selector, stranger));
        reg.setLink(stranger, TG_BOB, PROOF);
    }

    function test_setLink_sameHolderIsIdempotent() public {
        _link(bob, TG_BOB);
        _link(bob, TG_BOB);
        assertEq(reg.linksOf(bob).length, 1);
    }

    function test_setLink_movesToNewHolder() public {
        _link(bob, TG_BOB);
        _link(bob, GH_BOB);
        vm.expectEmit(true, true, false, true, address(reg));
        emit LinkRemoved(bob, TG_BOB, false);
        _link(alice, TG_BOB);
        assertEq(reg.holderOfLink(TG_BOB), alice);
        assertEq(reg.linksOf(bob).length, 1);
        assertEq(reg.linksOf(bob)[0], GH_BOB);
        assertEq(reg.linksOf(alice)[0], TG_BOB);
    }

    function test_removeMyLink_swapAndPop() public {
        _link(bob, TG_BOB);
        _link(bob, GH_BOB);
        _link(bob, WEB_BOB);
        vm.prank(bob);
        reg.removeMyLink(TG_BOB);
        bytes32[] memory l = reg.linksOf(bob);
        assertEq(l.length, 2);
        assertEq(l[0], WEB_BOB);
        assertEq(l[1], GH_BOB);
        assertEq(reg.holderOfLink(TG_BOB), address(0));
        // the moved key is still removable (index was updated)
        vm.prank(bob);
        reg.removeMyLink(WEB_BOB);
        assertEq(reg.linksOf(bob).length, 1);
        assertEq(reg.linksOf(bob)[0], GH_BOB);
    }

    function test_removeMyLink_notYours() public {
        _link(bob, TG_BOB);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(LegitnameRegistry.NotYourLink.selector, TG_BOB));
        reg.removeMyLink(TG_BOB);
    }

    function test_removeLink_byVerifier() public {
        _link(bob, TG_BOB);
        vm.expectEmit(true, true, false, true, address(reg));
        emit LinkRemoved(bob, TG_BOB, false);
        vm.prank(verifier);
        reg.removeLink(TG_BOB);
        assertEq(reg.linksOf(bob).length, 0);
    }

    function test_removeLink_missing() public {
        vm.prank(verifier);
        vm.expectRevert(abi.encodeWithSelector(LegitnameRegistry.LinkNotFound.selector, TG_BOB));
        reg.removeLink(TG_BOB);
    }

    function test_computeLinkKey() public view {
        assertEq(reg.computeLinkKey("telegram", "111"), TG_BOB);
    }

    // ============ records ============

    function test_setRecord_byHolder() public {
        bytes32 k = keccak256("addr:solana");
        vm.expectEmit(true, true, false, true, address(reg));
        emit RecordSet(bob, k, "7xKX");
        vm.prank(bob);
        reg.setRecord(k, "7xKX");
        assertEq(reg.record(bob, k), "7xKX");
    }

    function test_setRecord_nonHolderReverts() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(LegitnameRegistry.NotAgentIdHolder.selector, stranger));
        reg.setRecord(keccak256("x"), "y");
    }

    function test_setRecord_tooLong() public {
        string memory v = string(new bytes(257));
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(LegitnameRegistry.RecordTooLong.selector, 257));
        reg.setRecord(keccak256("x"), v);
    }

    function test_setRecordFor_byVerifier() public {
        vm.prank(verifier);
        reg.setRecordFor(bob, keccak256("addr:base"), "0xabc");
        assertEq(reg.record(bob, keccak256("addr:base")), "0xabc");
    }

    function test_setRecordFor_onlyVerifier() public {
        vm.prank(alice);
        vm.expectRevert(LegitnameRegistry.NotVerifier.selector);
        reg.setRecordFor(bob, keccak256("x"), "y");
    }

    // ============ owner ============

    function test_setVerifier() public {
        address nv = makeAddr("newVerifier");
        vm.prank(owner);
        reg.setVerifier(nv);
        assertEq(reg.verifier(), nv);
        vm.prank(verifier);
        vm.expectRevert(LegitnameRegistry.NotVerifier.selector);
        reg.setLink(bob, TG_BOB, PROOF);
    }

    function test_setVerifier_onlyOwner() public {
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, bob));
        reg.setVerifier(bob);
    }

    function test_setVerifier_zero() public {
        vm.prank(owner);
        vm.expectRevert(LegitnameRegistry.ZeroAddress.selector);
        reg.setVerifier(address(0));
    }

    function test_pause_blocksVerifierOnly() public {
        vm.prank(owner);
        reg.setVerifierPaused(true);
        vm.prank(verifier);
        vm.expectRevert(LegitnameRegistry.VerifierIsPaused.selector);
        reg.setLink(bob, TG_BOB, PROOF);
        // holder actions still work
        assertTrue(_send(bob, reg.PANIC_CODE()));
        assertTrue(_send(bob, CODE));
    }

    function test_ownershipIsTwoStep() public {
        address n = makeAddr("newOwner");
        vm.prank(owner);
        reg.transferOwnership(n);
        assertEq(reg.owner(), owner);
        vm.prank(n);
        reg.acceptOwnership();
        assertEq(reg.owner(), n);
    }

    // ============ status ============

    function test_statusOfHandle() public {
        _link(bob, TG_BOB);
        _send(bob, reg.PANIC_CODE());
        (address h, bool p, uint256 n) = reg.statusOfHandle("bob");
        assertEq(h, bob);
        assertTrue(p);
        assertEq(n, 1);
        (h, p, n) = reg.statusOfHandle("nobody");
        assertEq(h, address(0));
        assertFalse(p);
        assertEq(n, 0);
    }

    // ============ fuzz ============

    function testFuzz_pingAlwaysRefundsAndNeverHoldsFunds(uint256 amount) public {
        amount = bound(amount, 1, reg.MAX_PING());
        uint256 before = bob.balance;
        bool ok = _send(bob, amount);
        if (amount == reg.CLEAR_CODE()) {
            assertFalse(ok, "clear without panic reverts");
        } else {
            assertTrue(ok);
        }
        assertEq(bob.balance, before);
        assertEq(address(reg).balance, 0);
    }
}

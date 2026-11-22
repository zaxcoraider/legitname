// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Script, console } from "forge-std/Script.sol";
import { LegitnameRegistry } from "../src/LegitnameRegistry.sol";

/**
 * @notice Deploys LegitnameRegistry.
 * @dev Uses an encrypted Foundry keystore, never a raw private key:
 *        cast wallet import legitname-deployer --interactive
 *        VERIFIER=0x... OWNER=0x... forge script script/Deploy.s.sol \
 *          --rpc-url bsc --account legitname-deployer --broadcast --verify
 */
contract Deploy is Script {
    address internal constant AGENT_ID = 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F;

    function run() external returns (LegitnameRegistry reg) {
        address verifier = vm.envAddress("VERIFIER");
        address owner = vm.envAddress("OWNER");
        require(block.chainid == 56, "Deploy: not BNB Chain mainnet");
        require(AGENT_ID.code.length > 0, "Deploy: Agent ID registry missing");

        vm.startBroadcast();
        reg = new LegitnameRegistry(AGENT_ID, verifier, owner);
        vm.stopBroadcast();

        console.log("LegitnameRegistry:", address(reg));
        console.log("verifier:", verifier);
        console.log("owner:", owner);
    }
}

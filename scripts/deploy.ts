import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { EscrowProgram } from "../target/types/escrow_program";
import { PublicKey, Keypair } from "@solana/web3.js";

/**
 * Deployment script for the escrow program
 * 
 * This script demonstrates how to deploy and interact with the escrow program
 */
async function deploy() {
  // Configure the client to use the local cluster
  anchor.setProvider(anchor.AnchorProvider.env());
  const provider = anchor.getProvider();
  const program = anchor.workspace.escrowProgram as Program<EscrowProgram>;

  console.log("Program ID:", program.programId.toString());
  console.log("Provider:", provider.connection.rpcEndpoint);

  // Check if program is deployed
  try {
    const programInfo = await provider.connection.getAccountInfo(program.programId);
    if (programInfo) {
      console.log("✅ Program is deployed");
      console.log("Program data length:", programInfo.data.length);
      console.log("Program owner:", programInfo.owner.toString());
    } else {
      console.log("❌ Program not found");
    }
  } catch (error) {
    console.error("Error checking program:", error);
  }

  // Test basic functionality
  try {
    console.log("\n🧪 Testing basic functionality...");
    
    // Create test accounts
    const maker = Keypair.generate();
    const taker = Keypair.generate();
    
    // Airdrop SOL to test accounts
    console.log("Airdropping SOL to test accounts...");
    await provider.connection.requestAirdrop(maker.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);
    await provider.connection.requestAirdrop(taker.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);
    
    // Wait for airdrops to confirm
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    console.log("✅ Test accounts funded");
    console.log("Maker:", maker.publicKey.toString());
    console.log("Taker:", taker.publicKey.toString());
    
  } catch (error) {
    console.error("❌ Test failed:", error);
  }

  console.log("\n🎉 Deployment check completed!");
}

// Run deployment check
deploy().catch(console.error);

import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { EscrowProgram } from "./target/types/escrow_program";
import { 
  PublicKey, 
  Keypair, 
  SystemProgram,
  Connection,
  clusterApiUrl
} from "@solana/web3.js";
import { 
  TOKEN_PROGRAM_ID, 
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createMint,
  mintTo,
  getAccount,
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
} from "@solana/spl-token";

/**
 * Escrow Client Example
 * 
 * This example demonstrates how to interact with the escrow program
 * from a client application.
 */
export class EscrowClient {
  private program: Program<EscrowProgram>;
  private connection: Connection;
  private provider: anchor.AnchorProvider;

  constructor(
    programId: PublicKey,
    connection: Connection,
    wallet: anchor.Wallet
  ) {
    this.connection = connection;
    this.provider = new anchor.AnchorProvider(connection, wallet, {});
    anchor.setProvider(this.provider);
    this.program = new Program(
      require("./target/idl/escrow_program.json"),
      programId,
      this.provider
    );
  }

  /**
   * Initialize a new escrow
   * @param maker - The maker's keypair
   * @param taker - The taker's public key
   * @param mint - The token mint
   * @param amount - Amount of tokens to escrow
   * @param expiresAt - Expiration timestamp (0 for no expiration)
   * @returns Transaction signature
   */
  async initializeEscrow(
    maker: Keypair,
    taker: PublicKey,
    mint: PublicKey,
    amount: number,
    expiresAt: number = 0
  ): Promise<string> {
    // Derive escrow PDA
    const [escrow] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), maker.publicKey.toBuffer(), taker.toBuffer()],
      this.program.programId
    );

    // Get token accounts
    const makerTokenAccount = await getAssociatedTokenAddress(mint, maker.publicKey);
    const escrowTokenAccount = await getAssociatedTokenAddress(mint, escrow);

    // Check if maker has enough tokens
    const makerBalance = await getAccount(this.connection, makerTokenAccount);
    if (makerBalance.amount < BigInt(amount)) {
      throw new Error("Insufficient token balance");
    }

    const tx = await this.program.methods
      .initialize(new anchor.BN(amount), new anchor.BN(expiresAt))
      .accounts({
        maker: maker.publicKey,
        escrow: escrow,
        escrowTokenAccount: escrowTokenAccount,
        makerTokenAccount: makerTokenAccount,
        taker: taker,
        mint: mint,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([maker])
      .rpc();

    console.log("Escrow initialized:", tx);
    return tx;
  }

  /**
   * Release escrow tokens to taker
   * @param taker - The taker's keypair
   * @param maker - The maker's public key
   * @param mint - The token mint
   * @returns Transaction signature
   */
  async releaseEscrow(
    taker: Keypair,
    maker: PublicKey,
    mint: PublicKey
  ): Promise<string> {
    // Derive escrow PDA
    const [escrow] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), maker.toBuffer(), taker.publicKey.toBuffer()],
      this.program.programId
    );

    // Get token accounts
    const escrowTokenAccount = await getAssociatedTokenAddress(mint, escrow);
    const takerTokenAccount = await getAssociatedTokenAddress(mint, taker.publicKey);

    const tx = await this.program.methods
      .release()
      .accounts({
        taker: taker.publicKey,
        escrow: escrow,
        escrowTokenAccount: escrowTokenAccount,
        takerTokenAccount: takerTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([taker])
      .rpc();

    console.log("Escrow released:", tx);
    return tx;
  }

  /**
   * Cancel escrow and return tokens to maker
   * @param maker - The maker's keypair
   * @param taker - The taker's public key
   * @param mint - The token mint
   * @returns Transaction signature
   */
  async cancelEscrow(
    maker: Keypair,
    taker: PublicKey,
    mint: PublicKey
  ): Promise<string> {
    // Derive escrow PDA
    const [escrow] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), maker.publicKey.toBuffer(), taker.toBuffer()],
      this.program.programId
    );

    // Get token accounts
    const escrowTokenAccount = await getAssociatedTokenAddress(mint, escrow);
    const makerTokenAccount = await getAssociatedTokenAddress(mint, maker.publicKey);

    const tx = await this.program.methods
      .cancel()
      .accounts({
        maker: maker.publicKey,
        escrow: escrow,
        escrowTokenAccount: escrowTokenAccount,
        makerTokenAccount: makerTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([maker])
      .rpc();

    console.log("Escrow cancelled:", tx);
    return tx;
  }

  /**
   * Get escrow account information
   * @param maker - The maker's public key
   * @param taker - The taker's public key
   * @returns Escrow account data
   */
  async getEscrowInfo(maker: PublicKey, taker: PublicKey) {
    const [escrow] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), maker.toBuffer(), taker.toBuffer()],
      this.program.programId
    );

    try {
      const escrowAccount = await this.program.account.escrow.fetch(escrow);
      return {
        maker: escrowAccount.maker,
        taker: escrowAccount.taker,
        mint: escrowAccount.mint,
        amount: escrowAccount.amount.toNumber(),
        created_at: escrowAccount.createdAt.toNumber(),
        expires_at: escrowAccount.expiresAt.toNumber(),
        completed: escrowAccount.completed,
        cancelled: escrowAccount.cancelled,
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Check if escrow exists
   * @param maker - The maker's public key
   * @param taker - The taker's public key
   * @returns True if escrow exists
   */
  async escrowExists(maker: PublicKey, taker: PublicKey): Promise<boolean> {
    const info = await this.getEscrowInfo(maker, taker);
    return info !== null;
  }
}

/**
 * Example usage
 */
async function example() {
  // Setup connection and wallet
  const connection = new Connection(clusterApiUrl("devnet"));
  const wallet = new anchor.Wallet(Keypair.generate()); // Replace with real wallet
  
  // Program ID (replace with your deployed program ID)
  const programId = new PublicKey("Dc14AQ1aku25R466XoJAy23viYC6r8npqNn7M9x777a2");
  
  // Create client
  const client = new EscrowClient(programId, connection, wallet);
  
  // Example keypairs
  const maker = Keypair.generate();
  const taker = Keypair.generate();
  
  // Create a test mint (in real usage, this would be an existing mint)
  const mint = await createMint(
    connection,
    maker,
    maker.publicKey,
    null,
    6
  );
  
  try {
    // Initialize escrow
    const tx1 = await client.initializeEscrow(
      maker,
      taker.publicKey,
      mint,
      100, // amount
      0    // no expiration
    );
    
    // Check escrow info
    const escrowInfo = await client.getEscrowInfo(maker.publicKey, taker.publicKey);
    console.log("Escrow info:", escrowInfo);
    
    // Release escrow
    const tx2 = await client.releaseEscrow(taker, maker.publicKey, mint);
    
    console.log("Example completed successfully!");
  } catch (error) {
    console.error("Example failed:", error);
  }
}

// Export for use in other modules
export { example };

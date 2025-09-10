import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { EscrowProgram } from "../target/types/escrow_program";
import { 
  PublicKey, 
  Keypair, 
  SystemProgram,
  SYSVAR_RENT_PUBKEY 
} from "@solana/web3.js";
import { 
  TOKEN_PROGRAM_ID, 
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createMint,
  createAccount,
  mintTo,
  getAccount,
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
  createInitializeAccountInstruction,
  createMintToInstruction,
} from "@solana/spl-token";
import { expect } from "chai";

describe("escrow-program", () => {
  // Configure the client to use the local cluster.
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.escrowProgram as Program<EscrowProgram>;
  const provider = anchor.getProvider();

  // Test accounts
  let maker: Keypair;
  let taker: Keypair;
  let mint: PublicKey;
  let makerTokenAccount: PublicKey;
  let takerTokenAccount: PublicKey;
  let escrowTokenAccount: PublicKey;
  let escrow: PublicKey;

  const MINT_AMOUNT = 1000;
  const ESCROW_AMOUNT = 100;

  before(async () => {
    // Create test keypairs
    maker = Keypair.generate();
    taker = Keypair.generate();

    // Airdrop SOL to test accounts
    await provider.connection.requestAirdrop(maker.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);
    await provider.connection.requestAirdrop(taker.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);

    // Wait for airdrops to confirm
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Create a test mint
    mint = await createMint(
      provider.connection,
      maker,
      maker.publicKey,
      null,
      6
    );

    // Create token accounts
    makerTokenAccount = await getAssociatedTokenAddress(mint, maker.publicKey);
    takerTokenAccount = await getAssociatedTokenAddress(mint, taker.publicKey);

    // Create associated token accounts
    const createMakerATA = createAssociatedTokenAccountInstruction(
      maker.publicKey,
      makerTokenAccount,
      maker.publicKey,
      mint
    );

    const createTakerATA = createAssociatedTokenAccountInstruction(
      maker.publicKey,
      takerTokenAccount,
      taker.publicKey,
      mint
    );

    const tx = new anchor.web3.Transaction();
    tx.add(createMakerATA, createTakerATA);

    await provider.sendAndConfirm(tx, [maker]);

    // Mint tokens to maker
    await mintTo(
      provider.connection,
      maker,
      mint,
      makerTokenAccount,
      maker,
      MINT_AMOUNT
    );

    // Derive escrow PDA
    [escrow] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), maker.publicKey.toBuffer(), taker.publicKey.toBuffer()],
      program.programId
    );

    // Derive escrow token account
    escrowTokenAccount = await getAssociatedTokenAddress(mint, escrow);
  });

  it("Initialize escrow", async () => {
    const expiresAt = 0; // No expiration

    const tx = await program.methods
      .initialize(new anchor.BN(ESCROW_AMOUNT), new anchor.BN(expiresAt))
      .accounts({
        maker: maker.publicKey,
        escrow: escrow,
        escrowTokenAccount: escrowTokenAccount,
        makerTokenAccount: makerTokenAccount,
        taker: taker.publicKey,
        mint: mint,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([maker])
      .rpc();

    console.log("Initialize transaction signature:", tx);

    // Check escrow account
    const escrowAccount = await program.account.escrow.fetch(escrow);
    expect(escrowAccount.maker.toString()).to.equal(maker.publicKey.toString());
    expect(escrowAccount.taker.toString()).to.equal(taker.publicKey.toString());
    expect(escrowAccount.amount.toNumber()).to.equal(ESCROW_AMOUNT);
    expect(escrowAccount.completed).to.be.false;
    expect(escrowAccount.cancelled).to.be.false;

    // Check token balances
    const makerBalance = await getAccount(provider.connection, makerTokenAccount);
    const escrowBalance = await getAccount(provider.connection, escrowTokenAccount);
    
    expect(makerBalance.amount.toString()).to.equal((MINT_AMOUNT - ESCROW_AMOUNT).toString());
    expect(escrowBalance.amount.toString()).to.equal(ESCROW_AMOUNT.toString());
  });

  it("Release escrow", async () => {
    const tx = await program.methods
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

    console.log("Release transaction signature:", tx);

    // Check escrow account
    const escrowAccount = await program.account.escrow.fetch(escrow);
    expect(escrowAccount.completed).to.be.true;

    // Check token balances
    const takerBalance = await getAccount(provider.connection, takerTokenAccount);
    const escrowBalance = await getAccount(provider.connection, escrowTokenAccount);
    
    expect(takerBalance.amount.toString()).to.equal(ESCROW_AMOUNT.toString());
    expect(escrowBalance.amount.toString()).to.equal("0");
  });

  it("Should fail to release completed escrow", async () => {
    try {
      await program.methods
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
      
      expect.fail("Should have failed");
    } catch (error) {
      expect(error.message).to.include("EscrowAlreadyCompleted");
    }
  });

  it("Should fail to cancel completed escrow", async () => {
    try {
      await program.methods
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
      
      expect.fail("Should have failed");
    } catch (error) {
      expect(error.message).to.include("EscrowAlreadyCompleted");
    }
  });

  it("Initialize escrow with expiration", async () => {
    // Create new test accounts for expiration test
    const newMaker = Keypair.generate();
    const newTaker = Keypair.generate();
    
    await provider.connection.requestAirdrop(newMaker.publicKey, anchor.web3.LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Create new token account for maker
    const newMakerTokenAccount = await getAssociatedTokenAddress(mint, newMaker.publicKey);
    const createNewMakerATA = createAssociatedTokenAccountInstruction(
      newMaker.publicKey,
      newMakerTokenAccount,
      newMaker.publicKey,
      mint
    );

    const tx1 = new anchor.web3.Transaction();
    tx1.add(createNewMakerATA);
    await provider.sendAndConfirm(tx1, [newMaker]);

    // Mint tokens to new maker
    await mintTo(
      provider.connection,
      maker, // Using original maker as mint authority
      mint,
      newMakerTokenAccount,
      maker,
      MINT_AMOUNT
    );

    // Derive new escrow PDA
    const [newEscrow] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), newMaker.publicKey.toBuffer(), newTaker.publicKey.toBuffer()],
      program.programId
    );

    const newEscrowTokenAccount = await getAssociatedTokenAddress(mint, newEscrow);

    // Set expiration to 1 second from now
    const expiresAt = Math.floor(Date.now() / 1000) + 1;

    const tx2 = await program.methods
      .initialize(new anchor.BN(ESCROW_AMOUNT), new anchor.BN(expiresAt))
      .accounts({
        maker: newMaker.publicKey,
        escrow: newEscrow,
        escrowTokenAccount: newEscrowTokenAccount,
        makerTokenAccount: newMakerTokenAccount,
        taker: newTaker.publicKey,
        mint: mint,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([newMaker])
      .rpc();

    console.log("Initialize with expiration transaction signature:", tx2);

    // Wait for expiration
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Try to release expired escrow
    try {
      await program.methods
        .release()
        .accounts({
          taker: newTaker.publicKey,
          escrow: newEscrow,
          escrowTokenAccount: newEscrowTokenAccount,
          takerTokenAccount: await getAssociatedTokenAddress(mint, newTaker.publicKey),
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([newTaker])
        .rpc();
      
      expect.fail("Should have failed");
    } catch (error) {
      expect(error.message).to.include("EscrowExpired");
    }

    // Cancel expired escrow should work
    const tx3 = await program.methods
      .cancel()
      .accounts({
        maker: newMaker.publicKey,
        escrow: newEscrow,
        escrowTokenAccount: newEscrowTokenAccount,
        makerTokenAccount: newMakerTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([newMaker])
      .rpc();

    console.log("Cancel expired escrow transaction signature:", tx3);

    // Check that tokens were returned to maker
    const finalMakerBalance = await getAccount(provider.connection, newMakerTokenAccount);
    expect(finalMakerBalance.amount.toString()).to.equal(MINT_AMOUNT.toString());
  });

  it("Cancel escrow before expiration", async () => {
    // Create new test accounts for cancel test
    const cancelMaker = Keypair.generate();
    const cancelTaker = Keypair.generate();
    
    await provider.connection.requestAirdrop(cancelMaker.publicKey, anchor.web3.LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Create new token account for maker
    const cancelMakerTokenAccount = await getAssociatedTokenAddress(mint, cancelMaker.publicKey);
    const createCancelMakerATA = createAssociatedTokenAccountInstruction(
      cancelMaker.publicKey,
      cancelMakerTokenAccount,
      cancelMaker.publicKey,
      mint
    );

    const tx1 = new anchor.web3.Transaction();
    tx1.add(createCancelMakerATA);
    await provider.sendAndConfirm(tx1, [cancelMaker]);

    // Mint tokens to new maker
    await mintTo(
      provider.connection,
      maker, // Using original maker as mint authority
      mint,
      cancelMakerTokenAccount,
      maker,
      MINT_AMOUNT
    );

    // Derive new escrow PDA
    const [cancelEscrow] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), cancelMaker.publicKey.toBuffer(), cancelTaker.publicKey.toBuffer()],
      program.programId
    );

    const cancelEscrowTokenAccount = await getAssociatedTokenAddress(mint, cancelEscrow);

    // Initialize escrow
    const tx2 = await program.methods
      .initialize(new anchor.BN(ESCROW_AMOUNT), new anchor.BN(0))
      .accounts({
        maker: cancelMaker.publicKey,
        escrow: cancelEscrow,
        escrowTokenAccount: cancelEscrowTokenAccount,
        makerTokenAccount: cancelMakerTokenAccount,
        taker: cancelTaker.publicKey,
        mint: mint,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([cancelMaker])
      .rpc();

    console.log("Initialize for cancel test transaction signature:", tx2);

    // Cancel escrow
    const tx3 = await program.methods
      .cancel()
      .accounts({
        maker: cancelMaker.publicKey,
        escrow: cancelEscrow,
        escrowTokenAccount: cancelEscrowTokenAccount,
        makerTokenAccount: cancelMakerTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([cancelMaker])
      .rpc();

    console.log("Cancel escrow transaction signature:", tx3);

    // Check escrow account
    const escrowAccount = await program.account.escrow.fetch(cancelEscrow);
    expect(escrowAccount.cancelled).to.be.true;

    // Check that tokens were returned to maker
    const finalMakerBalance = await getAccount(provider.connection, cancelMakerTokenAccount);
    expect(finalMakerBalance.amount.toString()).to.equal(MINT_AMOUNT.toString());
  });

  it("Should fail to initialize with zero amount", async () => {
    const zeroMaker = Keypair.generate();
    const zeroTaker = Keypair.generate();
    
    await provider.connection.requestAirdrop(zeroMaker.publicKey, anchor.web3.LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    const [zeroEscrow] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), zeroMaker.publicKey.toBuffer(), zeroTaker.publicKey.toBuffer()],
      program.programId
    );

    try {
      await program.methods
        .initialize(new anchor.BN(0), new anchor.BN(0))
        .accounts({
          maker: zeroMaker.publicKey,
          escrow: zeroEscrow,
          escrowTokenAccount: await getAssociatedTokenAddress(mint, zeroEscrow),
          makerTokenAccount: await getAssociatedTokenAddress(mint, zeroMaker.publicKey),
          taker: zeroTaker.publicKey,
          mint: mint,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([zeroMaker])
        .rpc();
      
      expect.fail("Should have failed");
    } catch (error) {
      expect(error.message).to.include("InvalidAmount");
    }
  });
});

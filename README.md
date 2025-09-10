# Solana Escrow Program

A comprehensive escrow program built with Anchor framework for Solana blockchain. This program allows users to create secure token escrows with optional expiration times.

## Features

- **Initialize Escrow**: Create a new escrow with tokens
- **Release Escrow**: Transfer escrowed tokens to the taker
- **Cancel Escrow**: Return escrowed tokens to the maker
- **Expiration Support**: Optional time-based expiration
- **Security**: Comprehensive access controls and validation

## Program Structure

### Instructions

1. **Initialize**: Creates a new escrow account and transfers tokens from maker to escrow
2. **Release**: Transfers tokens from escrow to taker (only taker can call)
3. **Cancel**: Returns tokens from escrow to maker (only maker can call)

### Account Structure

```rust
pub struct Escrow {
    pub maker: Pubkey,        // The maker of the escrow
    pub taker: Pubkey,        // The taker of the escrow
    pub mint: Pubkey,         // The token mint
    pub amount: u64,          // Amount of tokens
    pub bump: u8,             // PDA bump seed
    pub created_at: i64,      // Creation timestamp
    pub expires_at: i64,      // Expiration timestamp (0 = no expiration)
    pub completed: bool,      // Whether escrow is completed
    pub cancelled: bool,      // Whether escrow is cancelled
}
```

## Getting Started

### Prerequisites

- Rust 1.70+
- Solana CLI 1.16+
- Anchor Framework 0.31+

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd escrow-program
```

2. Install dependencies:
```bash
yarn install
```

3. Build the program:
```bash
anchor build
```

4. Run tests:
```bash
anchor test
```

## Usage

### Client Example

```typescript
import { EscrowClient } from './client-example';

// Create client
const client = new EscrowClient(programId, connection, wallet);

// Initialize escrow
await client.initializeEscrow(
  maker,           // Maker keypair
  taker.publicKey, // Taker public key
  mint,            // Token mint
  100,             // Amount
  0                // No expiration
);

// Release escrow
await client.releaseEscrow(taker, maker.publicKey, mint);

// Cancel escrow
await client.cancelEscrow(maker, taker.publicKey, mint);
```

### Program Instructions

#### Initialize Escrow

```typescript
await program.methods
  .initialize(new anchor.BN(amount), new anchor.BN(expiresAt))
  .accounts({
    maker: maker.publicKey,
    escrow: escrowPDA,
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
```

#### Release Escrow

```typescript
await program.methods
  .release()
  .accounts({
    taker: taker.publicKey,
    escrow: escrowPDA,
    escrowTokenAccount: escrowTokenAccount,
    takerTokenAccount: takerTokenAccount,
    tokenProgram: TOKEN_PROGRAM_ID,
  })
  .signers([taker])
  .rpc();
```

#### Cancel Escrow

```typescript
await program.methods
  .cancel()
  .accounts({
    maker: maker.publicKey,
    escrow: escrowPDA,
    escrowTokenAccount: escrowTokenAccount,
    makerTokenAccount: makerTokenAccount,
    tokenProgram: TOKEN_PROGRAM_ID,
  })
  .signers([maker])
  .rpc();
```

## Security Features

### Access Controls

- Only the maker can cancel the escrow
- Only the taker can release the escrow
- Escrow cannot be released if already completed
- Escrow cannot be cancelled if already completed
- Expired escrows cannot be released

### Validation

- Amount must be greater than 0
- Expiration time must be in the future (if set)
- Token accounts must match the specified mint
- Proper PDA derivation and validation

## Error Handling

The program includes comprehensive error handling with custom error codes:

- `EscrowAlreadyCompleted`: Attempting to modify a completed escrow
- `EscrowCancelled`: Attempting to modify a cancelled escrow
- `EscrowExpired`: Attempting to release an expired escrow
- `InsufficientBalance`: Not enough tokens in account
- `InvalidAmount`: Amount must be greater than 0
- `InvalidExpiration`: Invalid expiration timestamp
- `UnauthorizedMaker`: Only maker can perform this action
- `UnauthorizedTaker`: Only taker can perform this action
- `EscrowNotFound`: Escrow account not found

## Testing

The program includes comprehensive tests covering:

- Basic escrow initialization and release
- Escrow cancellation
- Expiration handling
- Error conditions
- Access control validation

Run tests with:
```bash
anchor test
```

## Deployment

1. Update the program ID in `Anchor.toml` and `lib.rs`
2. Deploy to your chosen cluster:
```bash
anchor deploy --provider.cluster <cluster>
```

## License

This project is licensed under the MIT License.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## Support

For questions or support, please open an issue in the repository.

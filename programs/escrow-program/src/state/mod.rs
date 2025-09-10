use anchor_lang::prelude::*;

#[account]
pub struct Escrow {
    /// The maker of the escrow (initial depositor)
    pub maker: Pubkey,
    /// The taker of the escrow (recipient)
    pub taker: Pubkey,
    /// The mint of the token being escrowed
    pub mint: Pubkey,
    /// The amount of tokens being escrowed
    pub amount: u64,
    /// The bump seed for the escrow PDA
    pub bump: u8,
    /// The timestamp when the escrow was created
    pub created_at: i64,
    /// The timestamp when the escrow expires (0 means no expiration)
    pub expires_at: i64,
    /// Whether the escrow has been completed
    pub completed: bool,
    /// Whether the escrow has been cancelled
    pub cancelled: bool,
}

impl Escrow {
    pub const LEN: usize = 8 + // discriminator
        32 + // maker
        32 + // taker
        32 + // mint
        8 +  // amount
        1 +  // bump
        8 +  // created_at
        8 +  // expires_at
        1 +  // completed
        1;   // cancelled
}

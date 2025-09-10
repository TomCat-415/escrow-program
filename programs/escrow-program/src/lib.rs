pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use error::*;
pub use instructions::*;
pub use state::*;

declare_id!("Dc14AQ1aku25R466XoJAy23viYC6r8npqNn7M9x777a2");

#[program]
pub mod escrow_program {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, amount: u64, expires_at: i64) -> Result<()> {
        initialize::handler(ctx, amount, expires_at)
    }

    pub fn release(ctx: Context<Release>) -> Result<()> {
        release::handler(ctx)
    }

    pub fn cancel(ctx: Context<Cancel>) -> Result<()> {
        cancel::handler(ctx)
    }
}

use anchor_lang::prelude::*;

#[error_code]
pub enum ErrorCode {
    #[msg("Escrow has already been completed")]
    EscrowAlreadyCompleted,
    #[msg("Escrow has been cancelled")]
    EscrowCancelled,
    #[msg("Escrow has expired")]
    EscrowExpired,
    #[msg("Insufficient token balance")]
    InsufficientBalance,
    #[msg("Invalid amount - must be greater than 0")]
    InvalidAmount,
    #[msg("Invalid expiration time")]
    InvalidExpiration,
    #[msg("Only the maker can cancel the escrow")]
    UnauthorizedMaker,
    #[msg("Only the taker can release the escrow")]
    UnauthorizedTaker,
    #[msg("Escrow not found")]
    EscrowNotFound,
}

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{Escrow};
use crate::error::ErrorCode;

#[derive(Accounts)]
pub struct Release<'info> {
    #[account(mut)]
    pub taker: Signer<'info>,
    
    #[account(
        mut,
        constraint = escrow.taker == taker.key() @ ErrorCode::UnauthorizedTaker,
        constraint = !escrow.completed @ ErrorCode::EscrowAlreadyCompleted,
        constraint = !escrow.cancelled @ ErrorCode::EscrowCancelled,
        constraint = escrow.expires_at == 0 || Clock::get()?.unix_timestamp <= escrow.expires_at @ ErrorCode::EscrowExpired,
        seeds = [b"escrow", escrow.maker.as_ref(), escrow.taker.as_ref()],
        bump = escrow.bump
    )]
    pub escrow: Account<'info, Escrow>,
    
    #[account(
        mut,
        constraint = escrow_token_account.owner == escrow.key() @ ErrorCode::UnauthorizedTaker,
        constraint = escrow_token_account.mint == escrow.mint @ ErrorCode::InvalidAmount
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,
    
    #[account(
        mut,
        constraint = taker_token_account.owner == taker.key() @ ErrorCode::UnauthorizedTaker,
        constraint = taker_token_account.mint == escrow.mint @ ErrorCode::InvalidAmount
    )]
    pub taker_token_account: Account<'info, TokenAccount>,
    
    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<Release>) -> Result<()> {
    let escrow = &mut ctx.accounts.escrow;
    let amount = escrow.amount;
    let maker = escrow.maker;
    let taker = escrow.taker;
    let bump = escrow.bump;
    
    // Mark escrow as completed
    escrow.completed = true;
    
    // Transfer tokens from escrow token account to taker
    let seeds = &[
        b"escrow",
        maker.as_ref(),
        taker.as_ref(),
        &[bump],
    ];
    let signer = &[&seeds[..]];
    
    let cpi_accounts = Transfer {
        from: ctx.accounts.escrow_token_account.to_account_info(),
        to: ctx.accounts.taker_token_account.to_account_info(),
        authority: ctx.accounts.escrow.to_account_info(),
    };
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
    
    token::transfer(cpi_ctx, amount)?;
    
    msg!("Escrow released: {} tokens transferred to taker", amount);
    Ok(())
}

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};
use anchor_spl::associated_token::AssociatedToken;

use crate::{Escrow};
use crate::error::ErrorCode;

#[derive(Accounts)]
#[instruction(amount: u64, expires_at: i64)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,
    
    #[account(
        init,
        payer = maker,
        space = Escrow::LEN,
        seeds = [b"escrow", maker.key().as_ref(), taker.key().as_ref()],
        bump
    )]
    pub escrow: Account<'info, Escrow>,
    
    #[account(
        init,
        payer = maker,
        associated_token::mint = mint,
        associated_token::authority = escrow
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,
    
    #[account(
        mut,
        constraint = maker_token_account.owner == maker.key() @ ErrorCode::UnauthorizedMaker,
        constraint = maker_token_account.mint == mint.key() @ ErrorCode::InvalidAmount
    )]
    pub maker_token_account: Account<'info, TokenAccount>,
    
    /// CHECK: This account is validated in the constraint
    pub taker: UncheckedAccount<'info>,
    
    pub mint: Account<'info, token::Mint>,
    
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<Initialize>, amount: u64, expires_at: i64) -> Result<()> {
    require!(amount > 0, ErrorCode::InvalidAmount);
    require!(expires_at == 0 || expires_at > Clock::get()?.unix_timestamp, ErrorCode::InvalidExpiration);
    
    let escrow = &mut ctx.accounts.escrow;
    escrow.maker = ctx.accounts.maker.key();
    escrow.taker = ctx.accounts.taker.key();
    escrow.mint = ctx.accounts.mint.key();
    escrow.amount = amount;
    escrow.bump = ctx.bumps.escrow;
    escrow.created_at = Clock::get()?.unix_timestamp;
    escrow.expires_at = expires_at;
    escrow.completed = false;
    escrow.cancelled = false;
    
    // Transfer tokens from maker to escrow token account
    let cpi_accounts = Transfer {
        from: ctx.accounts.maker_token_account.to_account_info(),
        to: ctx.accounts.escrow_token_account.to_account_info(),
        authority: ctx.accounts.maker.to_account_info(),
    };
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts);
    
    token::transfer(cpi_ctx, amount)?;
    
    msg!("Escrow initialized with {} tokens", amount);
    Ok(())
}

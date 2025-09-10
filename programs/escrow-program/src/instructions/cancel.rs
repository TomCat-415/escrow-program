use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{Escrow};
use crate::error::ErrorCode;

#[derive(Accounts)]
pub struct Cancel<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,
    
    #[account(
        mut,
        constraint = escrow.maker == maker.key() @ ErrorCode::UnauthorizedMaker,
        constraint = !escrow.completed @ ErrorCode::EscrowAlreadyCompleted,
        constraint = !escrow.cancelled @ ErrorCode::EscrowCancelled,
        seeds = [b"escrow", escrow.maker.as_ref(), escrow.taker.as_ref()],
        bump = escrow.bump
    )]
    pub escrow: Account<'info, Escrow>,
    
    #[account(
        mut,
        constraint = escrow_token_account.owner == escrow.key() @ ErrorCode::UnauthorizedMaker,
        constraint = escrow_token_account.mint == escrow.mint @ ErrorCode::InvalidAmount
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,
    
    #[account(
        mut,
        constraint = maker_token_account.owner == maker.key() @ ErrorCode::UnauthorizedMaker,
        constraint = maker_token_account.mint == escrow.mint @ ErrorCode::InvalidAmount
    )]
    pub maker_token_account: Account<'info, TokenAccount>,
    
    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<Cancel>) -> Result<()> {
    let escrow = &mut ctx.accounts.escrow;
    let amount = escrow.amount;
    let maker = escrow.maker;
    let taker = escrow.taker;
    let bump = escrow.bump;
    
    // Mark escrow as cancelled
    escrow.cancelled = true;
    
    // Transfer tokens back from escrow token account to maker
    let seeds = &[
        b"escrow",
        maker.as_ref(),
        taker.as_ref(),
        &[bump],
    ];
    let signer = &[&seeds[..]];
    
    let cpi_accounts = Transfer {
        from: ctx.accounts.escrow_token_account.to_account_info(),
        to: ctx.accounts.maker_token_account.to_account_info(),
        authority: ctx.accounts.escrow.to_account_info(),
    };
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
    
    token::transfer(cpi_ctx, amount)?;
    
    msg!("Escrow cancelled: {} tokens returned to maker", amount);
    Ok(())
}

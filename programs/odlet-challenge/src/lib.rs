//! Odlet Daily challenge.
//!
//! One instruction: a wallet accepts the challenge for a Daily day. The program creates a record
//! account at `["challenge", player, day]`, so each wallet can accept each day once.
//!
//! The handle and score are what the challenge card showed. They are written by whoever signs the
//! transaction and are NOT verified on-chain; the game's server leaderboard stays the source of truth.

use solana_program::{
    account_info::{next_account_info, AccountInfo},
    clock::Clock,
    entrypoint::ProgramResult,
    msg,
    program::{invoke, invoke_signed},
    program_error::ProgramError,
    pubkey::Pubkey,
    rent::Rent,
    system_instruction, system_program,
    sysvar::Sysvar,
};

#[cfg(not(feature = "no-entrypoint"))]
solana_program::entrypoint!(process_instruction);

pub const SEED: &[u8] = b"challenge";
pub const VERSION: u8 = 1;
pub const MAX_HANDLE: usize = 20;
/// version 1 + player 32 + day 4 + score 4 + handle length 1 + handle 20 + accepted_at 8
pub const RECORD_LEN: usize = 70;
/// Unix day of 2026-09-01, which is Daily day 1 (boundary 00:00 UTC).
pub const FIRST_UNIX_DAY: i64 = 20_697;
const TAG_ACCEPT: u8 = 0;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChallengeError {
    /// The wallet already accepted this day's challenge.
    AlreadyAccepted = 0,
    /// Day 0, or a day that has not started yet.
    InvalidDay = 1,
    /// Handle longer than 20 bytes or outside `[A-Za-z0-9_]`.
    InvalidHandle = 2,
}

impl From<ChallengeError> for ProgramError {
    fn from(e: ChallengeError) -> Self {
        ProgramError::Custom(e as u32)
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct Accept<'a> {
    pub day: u32,
    pub score: u32,
    /// Empty for an open challenge with no challenger.
    pub handle: &'a [u8],
}

/// Layout: tag u8, day u32 LE, score u32 LE, handle length u8, handle bytes. Nothing may follow.
pub fn parse(data: &[u8]) -> Result<Accept<'_>, ProgramError> {
    if data.len() < 10 || data[0] != TAG_ACCEPT {
        return Err(ProgramError::InvalidInstructionData);
    }
    let day = u32::from_le_bytes([data[1], data[2], data[3], data[4]]);
    let score = u32::from_le_bytes([data[5], data[6], data[7], data[8]]);
    let len = data[9] as usize;
    let handle = &data[10..];
    if handle.len() != len {
        return Err(ProgramError::InvalidInstructionData);
    }
    if len > MAX_HANDLE || !handle.iter().all(|b| b.is_ascii_alphanumeric() || *b == b'_') {
        return Err(ChallengeError::InvalidHandle.into());
    }
    Ok(Accept { day, score, handle })
}

/// Daily day number at a unix timestamp.
pub fn daily_day(unix_timestamp: i64) -> i64 {
    unix_timestamp.div_euclid(86_400) - FIRST_UNIX_DAY + 1
}

pub fn encode_record(player: &Pubkey, accept: &Accept, accepted_at: i64) -> [u8; RECORD_LEN] {
    let mut out = [0u8; RECORD_LEN];
    out[0] = VERSION;
    out[1..33].copy_from_slice(player.as_ref());
    out[33..37].copy_from_slice(&accept.day.to_le_bytes());
    out[37..41].copy_from_slice(&accept.score.to_le_bytes());
    out[41] = accept.handle.len() as u8;
    out[42..42 + accept.handle.len()].copy_from_slice(accept.handle);
    out[62..70].copy_from_slice(&accepted_at.to_le_bytes());
    out
}

/// Accounts: `[signer, writable]` player, `[writable]` record PDA, `[]` system program.
pub fn process_instruction(program_id: &Pubkey, accounts: &[AccountInfo], data: &[u8]) -> ProgramResult {
    let accept = parse(data)?;
    let iter = &mut accounts.iter();
    let player = next_account_info(iter)?;
    let record = next_account_info(iter)?;
    let system = next_account_info(iter)?;

    if !player.is_signer {
        return Err(ProgramError::MissingRequiredSignature);
    }
    if system.key != &system_program::ID {
        return Err(ProgramError::IncorrectProgramId);
    }
    let day_bytes = accept.day.to_le_bytes();
    let (address, bump) = Pubkey::find_program_address(&[SEED, player.key.as_ref(), &day_bytes], program_id);
    if record.key != &address {
        return Err(ProgramError::InvalidSeeds);
    }
    let now = Clock::get()?.unix_timestamp;
    // One day of slack: the cluster clock can trail the game server around midnight UTC.
    if accept.day == 0 || i64::from(accept.day) > daily_day(now) + 1 {
        return Err(ChallengeError::InvalidDay.into());
    }
    if record.owner != &system_program::ID || !record.data_is_empty() {
        return Err(ChallengeError::AlreadyAccepted.into());
    }

    // Transfer + allocate + assign instead of create_account, which anyone could block by sending
    // lamports to the address first.
    let required = Rent::get()?.minimum_balance(RECORD_LEN);
    let missing = required.saturating_sub(record.lamports());
    if missing > 0 {
        invoke(
            &system_instruction::transfer(player.key, record.key, missing),
            &[player.clone(), record.clone(), system.clone()],
        )?;
    }
    let seeds: &[&[u8]] = &[SEED, player.key.as_ref(), &day_bytes, &[bump]];
    invoke_signed(
        &system_instruction::allocate(record.key, RECORD_LEN as u64),
        &[record.clone(), system.clone()],
        &[seeds],
    )?;
    invoke_signed(
        &system_instruction::assign(record.key, program_id),
        &[record.clone(), system.clone()],
        &[seeds],
    )?;

    record.try_borrow_mut_data()?.copy_from_slice(&encode_record(player.key, &accept, now));
    msg!("odlet: challenge accepted, day {}", accept.day);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn data(day: u32, score: u32, handle: &[u8]) -> Vec<u8> {
        let mut d = vec![TAG_ACCEPT];
        d.extend_from_slice(&day.to_le_bytes());
        d.extend_from_slice(&score.to_le_bytes());
        d.push(handle.len() as u8);
        d.extend_from_slice(handle);
        d
    }

    #[test]
    fn parses_with_and_without_a_challenger() {
        assert_eq!(parse(&data(90, 1226, b"mewo")).unwrap(), Accept { day: 90, score: 1226, handle: b"mewo" });
        assert!(parse(&data(90, 0, b"")).unwrap().handle.is_empty());
    }

    #[test]
    fn rejects_bad_data() {
        assert!(parse(&[]).is_err());
        assert!(parse(&data(90, 1, &[b'a'; 21])).is_err());
        assert!(parse(&data(90, 1, b"no space")).is_err());
        let mut trailing = data(90, 1, b"abc");
        trailing.push(0);
        assert!(parse(&trailing).is_err());
        let mut wrong_tag = data(90, 1, b"abc");
        wrong_tag[0] = 9;
        assert!(parse(&wrong_tag).is_err());
    }

    #[test]
    fn day_one_is_the_first_of_september_2026() {
        assert_eq!(daily_day(FIRST_UNIX_DAY * 86_400), 1);
        assert_eq!(daily_day(FIRST_UNIX_DAY * 86_400 - 1), 0);
        assert_eq!(daily_day((FIRST_UNIX_DAY + 89) * 86_400 + 3600), 90);
    }

    #[test]
    fn record_has_a_fixed_layout() {
        let player = Pubkey::new_from_array([7; 32]);
        let r = encode_record(&player, &Accept { day: 90, score: 5, handle: b"mewo" }, 42);
        assert_eq!(r[0], VERSION);
        assert_eq!(&r[1..33], player.as_ref());
        assert_eq!(r[41], 4);
        assert_eq!(&r[42..46], b"mewo");
        assert_eq!(&r[62..], &42i64.to_le_bytes());
    }
}

# Apex Girls Discord Bot

## Overview
A sophisticated Discord bot built with discord.js v14 for the Apex Girls community by NEORIGIN. Features a competitive monthly-resetting economy system, player-driven market, and comprehensive engagement mechanics using Discord's Components V2 for a polished UI.

## Recent Changes
- **October 17, 2025**: Initial bot implementation completed
  - Dynamic command handler with automatic global slash command registration
  - JSON flat-file database system with server-isolated data
  - Dual currency economy: Server XP and CI Tokens
  - Interactive onboarding tutorial using Components V2
  - Market system with multi-step purchase flow
  - Monthly reset scheduler with leaderboard rewards
  - XP earning system with anti-farming safeguards

## Project Architecture

### Core Files
- **`index.js`** - Main bot file with dynamic command/event handler, automatic slash command registration, and monthly reset scheduler
- **`database/db.js`** - JSON database utilities for user profiles, economy data, and market stock management
- **`database/data.json`** - Flat-file database (auto-created, gitignored)

### Commands (`/commands`)
- **`profile.js`** - Display user's monthly stats with Components V2 rank card
- **`market.js`** - Apex Market store with Select Menu → Modal → Confirmation flow
- **`leaderboard.js`** - Show top 10 players ranked by Server XP

### Events (`/events`)
- **`messageCreate.js`** - XP earning system with rate limiting and level progression

### Utilities (`/utils`)
- **`tutorial.js`** - Interactive 3-step onboarding tutorial for new users

## Features

### Dual Currency System
1. **Server XP & Level** (Status/Access)
   - Unlocks Market Tiers
   - Determines Leaderboard rank
   - Resets monthly
   - Formula: `XP_needed = 100 + (0.5 × Level)`

2. **CI Tokens** (Spending Currency)
   - Used for market purchases
   - Earned upon leveling up (starting from Level 1)
   - Resets monthly
   - Daily soft cap: 70 tokens per UTC day (2100/month max)
   - Daily tracking resets at 00:00 UTC each day
   - Formula: `CI_Granted = 5 + (0.25 × (Level - 1))`
   - Level 1 grants 5 tokens, Level 2 grants 5 tokens, Level 3 grants 6 tokens, etc.

### XP Earning Mechanics
- **Chat Messages**: 1-5 XP based on message length
  - Short (≤20 chars): 1 XP
  - Medium (21-50 chars): 2 XP
  - Long (51-100 chars): 3 XP
  - Very Long (>100 chars): 5 XP
- **Rate Limiting**: 60-second cooldown per user (MEE6-style anti-farming)
- **Visual Feedback**: ⬆️ reaction on level up

### Apex Market
12 purchasable items with per-user monthly stock:
- Twilight/Weapon/Advanced Echo Permits (50 CI, 15 stock)
- Purifier Metal/Ion Probes/Stellaris EXP (30-40 CI, 20 stock)
- Starmap Echo/Starsea Ticket (85-100 CI, 10 stock)
- Diamond Blind Box/Red 2-Star Equipment (100 CI, 10-15 stock)
- SSR+ Stellaris Selection Box (400 CI, 2 stock, Lv11+)
- Lottery Ticket (150 CI, unlimited, Lv21+)

### Monthly Reset System
- **Schedule**: 1st of each month at 00:00 UTC (node-cron)
- **Actions**:
  - Pay out leaderboard rewards (top 5 players)
  - Reset all Server XP and Levels to 0
  - Reset all CI Tokens to 0
  - Replenish all market stock to max values

### Leaderboard Rewards
- 1st Place: 5x Starmap Echo
- 2nd Place: 4x Starmap Echo
- 3rd Place: 3x Starmap Echo
- 4th-5th Place: 2x Starmap Echo each

Rewards delivered as redeemable codes via DM after reset.

## Technical Stack

### Dependencies
- `discord.js` v14 - Discord API wrapper with Components V2 support
- `node-cron` - Monthly reset scheduler
- `chalk` v4 - Console styling (CommonJS compatible)

### Environment Variables (Replit Secrets)
- `BOT_TOKEN` - Discord bot authentication token
- `CLIENT_ID` - Discord application client ID

### Discord Intents Required
- `Guilds` - Access server information
- `GuildMessages` - Read messages for XP earning
- `MessageContent` - Access message content for length-based XP
- `GuildMembers` - Fetch user information for leaderboard

## Data Structure

### Server-Isolated User Profile
```json
{
  "userId": "string",
  "guildId": "string",
  "xp": 0,
  "level": 0,
  "ciTokens": 0,
  "onboarded": false,
  "lastXPGain": 0,
  "marketStock": {
    "twilight_echo": 15,
    "weapon_echo": 15,
    // ... all market items
  }
}
```

## User Experience Flow

### New User Onboarding
1. First command interaction triggers tutorial
2. 3-step interactive walkthrough (Components V2)
   - Step 1: Introduction to Apex Grid
   - Step 2: Dual currency system explanation
   - Step 3: Market & monthly reset overview
3. Profile created after completion
4. Full bot access granted

### Market Purchase Flow
1. `/market` → Display items with Components V2
2. Select item from dropdown menu
3. Modal appears → Enter quantity
4. Validation: Level requirement, stock, CI balance
5. Confirmation buttons → Confirm/Cancel
6. Success → Code delivered via DM + ephemeral channel message

## User Preferences
- **UI Framework**: All responses must use Components V2 (ContainerBuilder, SectionBuilder, etc.)
- **Database**: JSON flat-file only, no external DB services
- **Data Isolation**: Strict per-server data separation
- **Command Registration**: Global commands, auto-deployed on startup
- **Console Logging**: Chalk-styled, detailed startup sequence

## Known Limitations
- Components V2 disables `content` and `embeds` fields (use TextDisplay/Container instead)
- Components V2 cannot use polls or stickers
- Maximum 40 components per message
- Modal inputs limited to text only

## Future Enhancements
- Emoji/sticker bonus XP detection
- Event-based XP bonus system
- Admin panel commands
- Monthly data archiving
- Market item customization
- Achievement/badge system
- User trading system

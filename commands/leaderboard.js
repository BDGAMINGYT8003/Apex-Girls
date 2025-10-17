const { SlashCommandBuilder, ContainerBuilder, SectionBuilder, MessageFlags } = require('discord.js');
const { getLeaderboard, getUser, createUser } = require('../database/db');
const { showTutorial } = require('../utils/tutorial');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('View the current monthly leaderboard'),
    
    async execute(interaction) {
        let user = getUser(interaction.guild.id, interaction.user.id);
        
        if (!user) {
            user = createUser(interaction.guild.id, interaction.user.id);
        }

        if (!user.onboarded) {
            return await showTutorial(interaction);
        }

        const leaderboard = getLeaderboard(interaction.guild.id, 10);

        if (leaderboard.length === 0) {
            const emptyContainer = new ContainerBuilder()
                .setAccentColor(0xFFD700)
                .addSectionComponents(
                    section => section
                        .addTextDisplayComponents(
                            text => text.setContent(`# 🏆 Monthly Leaderboard`),
                            text => text.setContent(`No data yet! Start chatting to claim your spot on the leaderboard!`)
                        )
                );

            return await interaction.reply({
                components: [emptyContainer],
                flags: MessageFlags.IsComponentsV2,
                ephemeral: true
            });
        }

        const leaderboardContainer = new ContainerBuilder()
            .setAccentColor(0xFFD700)
            .addSectionComponents(
                section => section
                    .addTextDisplayComponents(
                        text => text.setContent(`# 🏆 Apex Grid Leaderboard`),
                        text => text.setContent(`**Current Monthly Cycle** • Top players win exclusive prizes!`)
                    )
            )
            .addSeparatorComponents(separator => separator);

        const medals = ['🥇', '🥈', '🥉'];

        for (let i = 0; i < Math.min(leaderboard.length, 10); i++) {
            const player = leaderboard[i];
            const rankIcon = i < 3 ? medals[i] : `**${i + 1}.**`;
            
            try {
                const discordUser = await interaction.client.users.fetch(player.userId);
                const displayText = `${rankIcon} **${discordUser.username}**\n└─ Level ${player.level} • ${player.xp.toLocaleString()} XP`;
                
                leaderboardContainer.addSectionComponents(
                    section => section
                        .addTextDisplayComponents(
                            text => text.setContent(displayText)
                        )
                );
            } catch (error) {
                const displayText = `${rankIcon} **Unknown User**\n└─ Level ${player.level} • ${player.xp.toLocaleString()} XP`;
                
                leaderboardContainer.addSectionComponents(
                    section => section
                        .addTextDisplayComponents(
                            text => text.setContent(displayText)
                        )
                );
            }
        }

        leaderboardContainer.addSeparatorComponents(separator => separator)
            .addSectionComponents(
                section => section
                    .addTextDisplayComponents(
                        text => text.setContent(`## 🎁 Monthly Prizes\n**1st Place:** 5x Starmap Echo\n**2nd Place:** 4x Starmap Echo\n**3rd Place:** 3x Starmap Echo\n**4th-5th:** 2x Starmap Echo each`)
                    )
            );

        await interaction.reply({
            components: [leaderboardContainer],
            flags: MessageFlags.IsComponentsV2,
            ephemeral: true
        });
    }
};

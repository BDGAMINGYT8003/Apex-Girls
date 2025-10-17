const { 
    ContainerBuilder, 
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    MessageFlags 
} = require('discord.js');
const { updateUser } = require('../database/db');

async function showTutorial(interaction) {
    const step1 = new ContainerBuilder()
        .setAccentColor(0xFF6B9D)
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`# 🌟 Welcome to Apex Grid!`),
            new TextDisplayBuilder().setContent(`The premier engagement system for **Apex Girls** community!`)
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## 🎯 What is Apex Grid?\n\nApex Grid is a competitive monthly economy where you earn **Server XP** and **CI Tokens** by engaging with the community. Climb the leaderboard, unlock exclusive rewards, and dominate the Apex Market!`)
        );

    const nextButton = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('tutorial_step2')
                .setLabel('Next →')
                .setStyle(ButtonStyle.Primary)
        );

    await interaction.reply({
        components: [step1, nextButton],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
    });

    const collector = interaction.channel.createMessageComponentCollector({
        filter: i => i.user.id === interaction.user.id,
        time: 300000
    });

    collector.on('collect', async i => {
        if (i.customId === 'tutorial_step2') {
            const step2 = new ContainerBuilder()
                .setAccentColor(0x00D9FF)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 💎 Dual Currency System`)
                )
                .addSeparatorComponents(new SeparatorBuilder())
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ⚡ Server XP & Level\n• Unlocks Market Tiers\n• Determines Leaderboard rank\n• **Resets monthly**\n\nEarn by chatting and participating!`),
                    new TextDisplayBuilder().setContent(`### 🪙 CI Tokens (Calamity Intel)\n• Spending currency for the Market\n• Earned when you level up\n• **Resets monthly**\n• Daily cap: 70 tokens`)
                );

            const nextButton2 = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('tutorial_step3')
                        .setLabel('Next →')
                        .setStyle(ButtonStyle.Primary)
                );

            await i.update({
                components: [step2, nextButton2],
                flags: MessageFlags.IsComponentsV2
            });
        } else if (i.customId === 'tutorial_step3') {
            const step3 = new ContainerBuilder()
                .setAccentColor(0xFFD700)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 🏪 The Apex Market & Monthly Reset`)
                )
                .addSeparatorComponents(new SeparatorBuilder())
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### 🛒 Market Features\n• Purchase exclusive in-game items\n• Each user has **personal monthly stock**\n• Items have level requirements\n• Receive instant reward codes`),
                    new TextDisplayBuilder().setContent(`### 🔄 Monthly Reset (1st of each month)\n• All XP & Levels reset to 0\n• All CI Tokens reset to 0\n• Market stock replenished\n• Top 5 players win prizes!`)
                );

            const finishButton = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('tutorial_finish')
                        .setLabel('Got it! ✓')
                        .setStyle(ButtonStyle.Success)
                );

            await i.update({
                components: [step3, finishButton],
                flags: MessageFlags.IsComponentsV2
            });
        } else if (i.customId === 'tutorial_finish') {
            updateUser(interaction.guild.id, interaction.user.id, { onboarded: true });

            const completion = new ContainerBuilder()
                .setAccentColor(0x00FF88)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`# ✅ You're all set!`),
                    new TextDisplayBuilder().setContent(`Start chatting to earn XP and CI Tokens!\n\n**Commands:**\n• \`/profile\` - View your stats\n• \`/market\` - Browse the Apex Market\n• \`/leaderboard\` - See top players`)
                );

            await i.update({
                components: [completion],
                flags: MessageFlags.IsComponentsV2
            });

            collector.stop();
        }
    });
}

module.exports = { showTutorial };

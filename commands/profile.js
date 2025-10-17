const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags } = require('discord.js');
const { getUser, createUser, getXPForNextLevel } = require('../database/db');
const { showTutorial } = require('../utils/tutorial');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profile')
        .setDescription('View your Apex Grid profile and monthly stats'),
    
    async execute(interaction) {
        let user = getUser(interaction.guild.id, interaction.user.id);
        
        if (!user) {
            user = createUser(interaction.guild.id, interaction.user.id);
        }

        if (!user.onboarded) {
            return await showTutorial(interaction);
        }

        const xpForNext = getXPForNextLevel(user.level);
        const progress = user.level === 0 ? (user.xp / xpForNext) * 100 : ((user.xp % xpForNext) / xpForNext) * 100;
        const progressBar = generateProgressBar(progress);

        const profileContainer = new ContainerBuilder()
            .setAccentColor(0x00D9FF)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`# 🎮 ${interaction.user.username}'s Apex Grid Profile`),
                new TextDisplayBuilder().setContent(`**Current Monthly Cycle** • Resets on the 1st of each month`)
            )
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## 📊 Statistics\n**Level:** ${user.level}\n**Total XP:** ${user.xp.toFixed(2)}\n**CI Tokens:** ${user.ciTokens.toLocaleString()}`),
                new TextDisplayBuilder().setContent(`## 📈 Progress to Level ${user.level + 1}\n${progressBar}\n**${user.xp.toFixed(2)}** / **${xpForNext}** XP`)
            );

        await interaction.reply({
            components: [profileContainer],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
        });
    }
};

function generateProgressBar(percentage) {
    const filled = Math.floor(percentage / 10);
    const empty = 10 - filled;
    return `${'▰'.repeat(filled)}${'▱'.repeat(empty)} ${percentage.toFixed(1)}%`;
}

const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { getUser, createUser, updateUser, getXPForNextLevel, getCITokensForLevel } = require('../database/db');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('grant')
        .setDescription('Grants currency to a user.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addStringOption(option =>
            option.setName('currency')
                .setDescription('The currency to grant.')
                .setRequired(true)
                .addChoices(
                    { name: 'XP', value: 'xp' },
                    { name: 'CI Tokens', value: 'ci_tokens' }
                ))
        .addNumberOption(option =>
            option.setName('amount')
                .setDescription('The amount to grant.')
                .setRequired(true))
        .addUserOption(option =>
            option.setName('user')
                .setDescription('The user to grant the currency to.')
                .setRequired(true)),

    async execute(interaction) {
        const currency = interaction.options.getString('currency');
        const amount = interaction.options.getNumber('amount');
        const targetUser = interaction.options.getUser('user');

        if (amount <= 0) {
            const errorContainer = new ContainerBuilder()
                .setAccentColor(0xFF0000)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('❌ **Error:** Please provide a positive amount.')
                );
            return await interaction.reply({ components: [errorContainer], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        let user = getUser(interaction.guild.id, targetUser.id);
        if (!user) {
            user = createUser(interaction.guild.id, targetUser.id);
        }

        const updatePayload = {};

        if (currency === 'xp') {
            let newXP = user.xp + amount;
            let newLevel = user.level;
            let ciGainedOnLevelUp = 0;

            let xpForNext = getXPForNextLevel(newLevel);
            while (newXP >= xpForNext) {
                newXP -= xpForNext;
                newLevel++;
                ciGainedOnLevelUp += getCITokensForLevel(newLevel);
                xpForNext = getXPForNextLevel(newLevel);
            }

            updatePayload.xp = parseFloat(newXP.toFixed(2));
            updatePayload.level = newLevel;
            if (ciGainedOnLevelUp > 0) {
                updatePayload.ciTokens = user.ciTokens + ciGainedOnLevelUp;
            }
        } else { // ci_tokens
            updatePayload.ciTokens = user.ciTokens + amount;
        }

        const updatedUser = updateUser(interaction.guild.id, targetUser.id, updatePayload);

        // Send DM Notification
        try {
            const currencyName = currency === 'xp' ? 'XP' : 'CI Tokens';
            const dmContainer = new ContainerBuilder()
                .setAccentColor(0x00FF00)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('## 🎁 Currency Grant Receipt'),
                    new TextDisplayBuilder().setContent(`You have been granted currency by a moderator.`)
                )
                .addSeparatorComponents(new SeparatorBuilder())
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`**Moderator:** ${interaction.user.username}\n**Amount:** ${amount.toLocaleString()} ${currencyName}\n**New Balance:** ${updatedUser[currency === 'xp' ? 'xp' : 'ciTokens'].toLocaleString()} ${currencyName}`)
                );

            await targetUser.send({ components: [dmContainer], flags: MessageFlags.IsComponentsV2 });
        } catch (error) {
            console.error(`Could not send DM to ${targetUser.tag}.`, error);
        }

        // Send command feedback
        const feedbackContainer = new ContainerBuilder()
            .setAccentColor(0x00FF00)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`✅ **Success!** You have granted ${amount.toLocaleString()} ${currency === 'xp' ? 'XP' : 'CI Tokens'} to ${targetUser.username}.`)
            );

        await interaction.reply({ components: [feedbackContainer], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
};
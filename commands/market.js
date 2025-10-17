const { 
    SlashCommandBuilder, 
    ContainerBuilder, 
    SectionBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags 
} = require('discord.js');
const { getUser, createUser, updateUser, MARKET_ITEMS, generateRewardCode } = require('../database/db');
const { showTutorial } = require('../utils/tutorial');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('market')
        .setDescription('Browse and purchase items from the Apex Market'),
    
    async execute(interaction) {
        let user = getUser(interaction.guild.id, interaction.user.id);
        
        if (!user) {
            user = createUser(interaction.guild.id, interaction.user.id);
        }

        if (!user.onboarded) {
            return await showTutorial(interaction);
        }

        const marketContainer = new ContainerBuilder()
            .setAccentColor(0xFF6B9D)
            .addSectionComponents(
                section => section
                    .addTextDisplayComponents(
                        text => text.setContent(`# 🏪 Apex Market`),
                        text => text.setContent(`**Your CI Tokens:** ${user.ciTokens.toLocaleString()} | **Your Level:** ${user.level}`)
                    )
            )
            .addSeparatorComponents(separator => separator)
            .addSectionComponents(
                section => section
                    .addTextDisplayComponents(
                        text => text.setContent(`## 📦 Available Items\nSelect an item below to purchase:`)
                    )
            );

        let itemsText = '';
        MARKET_ITEMS.forEach((item, index) => {
            const stock = user.marketStock[item.id];
            const stockDisplay = stock === -1 ? '∞' : stock;
            const levelReqDisplay = item.levelReq > 1 ? ` • Lv${item.levelReq}+` : '';
            itemsText += `**${item.name}**\n└─ ${item.cost} CI${levelReqDisplay} • Stock: ${stockDisplay}\n\n`;
        });

        marketContainer.addSectionComponents(
            section => section
                .addTextDisplayComponents(
                    text => text.setContent(itemsText.trim())
                )
        );

        const selectMenu = new ActionRowBuilder()
            .addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('market_select')
                    .setPlaceholder('Choose an item to purchase')
                    .addOptions(
                        MARKET_ITEMS.map(item => ({
                            label: item.name,
                            description: `${item.cost} CI • Level ${item.levelReq}+`,
                            value: item.id
                        }))
                    )
            );

        await interaction.reply({
            components: [marketContainer, selectMenu],
            flags: MessageFlags.IsComponentsV2,
            ephemeral: true
        });

        const collector = interaction.channel.createMessageComponentCollector({
            filter: i => i.user.id === interaction.user.id,
            time: 300000
        });

        let selectedItem = null;
        let quantity = 0;

        collector.on('collect', async i => {
            if (i.customId === 'market_select') {
                selectedItem = MARKET_ITEMS.find(item => item.id === i.values[0]);
                const userNow = getUser(interaction.guild.id, interaction.user.id);

                if (userNow.level < selectedItem.levelReq) {
                    const errorContainer = new ContainerBuilder()
                        .setAccentColor(0xFF0000)
                        .addSectionComponents(
                            section => section
                                .addTextDisplayComponents(
                                    text => text.setContent(`❌ **Level Requirement Not Met**`),
                                    text => text.setContent(`You need to be **Level ${selectedItem.levelReq}** to purchase this item.\nYour current level: **${userNow.level}**`)
                                )
                        );

                    return await i.update({
                        components: [errorContainer],
                        flags: MessageFlags.IsComponentsV2
                    });
                }

                const modal = new ModalBuilder()
                    .setCustomId('market_quantity')
                    .setTitle(`Purchase: ${selectedItem.name}`);

                const quantityInput = new TextInputBuilder()
                    .setCustomId('quantity')
                    .setLabel('Quantity')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Enter quantity (e.g., 1)')
                    .setRequired(true)
                    .setMinLength(1)
                    .setMaxLength(3);

                const actionRow = new ActionRowBuilder().addComponents(quantityInput);
                modal.addComponents(actionRow);

                await i.showModal(modal);
            } else if (i.customId === 'confirm_purchase') {
                const userNow = getUser(interaction.guild.id, interaction.user.id);
                const totalCost = selectedItem.cost * quantity;
                const currentStock = userNow.marketStock[selectedItem.id];

                if (userNow.ciTokens < totalCost) {
                    const errorContainer = new ContainerBuilder()
                        .setAccentColor(0xFF0000)
                        .addSectionComponents(
                            section => section
                                .addTextDisplayComponents(
                                    text => text.setContent(`❌ **Insufficient CI Tokens**`),
                                    text => text.setContent(`You need **${totalCost}** CI but only have **${userNow.ciTokens}** CI.`)
                                )
                        );

                    return await i.update({
                        components: [errorContainer],
                        flags: MessageFlags.IsComponentsV2
                    });
                }

                if (currentStock !== -1 && quantity > currentStock) {
                    const errorContainer = new ContainerBuilder()
                        .setAccentColor(0xFF0000)
                        .addSectionComponents(
                            section => section
                                .addTextDisplayComponents(
                                    text => text.setContent(`❌ **Insufficient Stock**`),
                                    text => text.setContent(`You only have **${currentStock}** of this item available this month.`)
                                )
                        );

                    return await i.update({
                        components: [errorContainer],
                        flags: MessageFlags.IsComponentsV2
                    });
                }

                const newStock = currentStock === -1 ? -1 : currentStock - quantity;
                const newMarketStock = { ...userNow.marketStock, [selectedItem.id]: newStock };

                updateUser(interaction.guild.id, interaction.user.id, {
                    ciTokens: userNow.ciTokens - totalCost,
                    marketStock: newMarketStock
                });

                const code = generateRewardCode(selectedItem.id, quantity);

                const successContainer = new ContainerBuilder()
                    .setAccentColor(0x00FF88)
                    .addSectionComponents(
                        section => section
                            .addTextDisplayComponents(
                                text => text.setContent(`✅ **Purchase Successful!**`),
                                text => text.setContent(`**Item:** ${selectedItem.name}\n**Quantity:** ${quantity}\n**Cost:** ${totalCost} CI\n\n**Reward Code:** \`${code}\`\n\n⚠️ Copy this code before it disappears!\n📬 A copy has also been sent to your DMs.`)
                            )
                    );

                try {
                    await i.user.send({
                        content: `🎁 **Apex Market Purchase Receipt**\n\n**Item:** ${selectedItem.name}\n**Quantity:** ${quantity}\n**Reward Code:** \`${code}\`\n\nRedeem this code in-game to receive your items!\n\n*This code was also sent in the server channel.*`
                    });
                } catch (error) {
                    console.log('Could not send DM to user');
                }

                await i.update({
                    components: [successContainer],
                    flags: MessageFlags.IsComponentsV2
                });

                collector.stop();
            } else if (i.customId === 'cancel_purchase') {
                const cancelContainer = new ContainerBuilder()
                    .setAccentColor(0xFFD700)
                    .addSectionComponents(
                        section => section
                            .addTextDisplayComponents(
                                text => text.setContent(`❌ Purchase cancelled.`)
                            )
                    );

                await i.update({
                    components: [cancelContainer],
                    flags: MessageFlags.IsComponentsV2
                });

                collector.stop();
            }
        });

        const modalCollector = interaction.client.on('interactionCreate', async i => {
            if (!i.isModalSubmit() || i.customId !== 'market_quantity') return;
            if (i.user.id !== interaction.user.id) return;

            const quantityValue = parseInt(i.fields.getTextInputValue('quantity'));

            if (isNaN(quantityValue) || quantityValue < 1) {
                const errorContainer = new ContainerBuilder()
                    .setAccentColor(0xFF0000)
                    .addSectionComponents(
                        section => section
                            .addTextDisplayComponents(
                                text => text.setContent(`❌ **Invalid Quantity**`),
                                text => text.setContent(`Please enter a valid number greater than 0.`)
                            )
                    );

                return await i.reply({
                    components: [errorContainer],
                    flags: MessageFlags.IsComponentsV2,
                    ephemeral: true
                });
            }

            quantity = quantityValue;
            const totalCost = selectedItem.cost * quantity;

            const confirmContainer = new ContainerBuilder()
                .setAccentColor(0x00D9FF)
                .addSectionComponents(
                    section => section
                        .addTextDisplayComponents(
                            text => text.setContent(`## 🛒 Confirm Purchase`),
                            text => text.setContent(`**Item:** ${selectedItem.name}\n**Quantity:** ${quantity}\n**Total Cost:** ${totalCost} CI\n\nProceed with this purchase?`)
                        )
                );

            const confirmButtons = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('confirm_purchase')
                        .setLabel('Confirm Purchase')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId('cancel_purchase')
                        .setLabel('Cancel')
                        .setStyle(ButtonStyle.Danger)
                );

            await i.reply({
                components: [confirmContainer, confirmButtons],
                flags: MessageFlags.IsComponentsV2,
                ephemeral: true
            });
        });
    }
};

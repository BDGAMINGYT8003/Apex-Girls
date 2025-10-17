const { 
    SlashCommandBuilder, 
    ContainerBuilder, 
    TextDisplayBuilder,
    SeparatorBuilder,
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
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`# 🏪 Apex Market`),
                new TextDisplayBuilder().setContent(`**Your CI Tokens:** ${user.ciTokens.toLocaleString()} | **Your Level:** ${user.level}`)
            )
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## 📦 Available Items\nSelect an item below to purchase:`)
            );

        let itemsText = '';
        MARKET_ITEMS.forEach((item, index) => {
            const stock = user.marketStock[item.id];
            const stockDisplay = stock === -1 ? '∞' : stock;
            const levelReqDisplay = item.levelReq > 1 ? ` • Lv${item.levelReq}+` : '';
            itemsText += `**${item.name}**\n└─ ${item.cost} CI${levelReqDisplay} • Stock: ${stockDisplay}\n\n`;
        });

        marketContainer.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(itemsText.trim())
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
            flags: MessageFlags.IsComponentsV2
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
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`❌ **Level Requirement Not Met**`),
                            new TextDisplayBuilder().setContent(`You need to be **Level ${selectedItem.levelReq}** to purchase this item.\nYour current level: **${userNow.level}**`)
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
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`❌ **Insufficient CI Tokens**`),
                            new TextDisplayBuilder().setContent(`You need **${totalCost}** CI but only have **${userNow.ciTokens}** CI.`)
                        );

                    return await i.update({
                        components: [errorContainer],
                        flags: MessageFlags.IsComponentsV2
                    });
                }

                if (currentStock !== -1 && quantity > currentStock) {
                    const errorContainer = new ContainerBuilder()
                        .setAccentColor(0xFF0000)
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`❌ **Insufficient Stock**`),
                            new TextDisplayBuilder().setContent(`You only have **${currentStock}** of this item available this month.`)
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
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`✅ **Purchase Successful!**`),
                        new TextDisplayBuilder().setContent(`**Item:** ${selectedItem.name}\n**Quantity:** ${quantity}\n**Cost:** ${totalCost} CI\n\n**Reward Code:** \`${code}\`\n\n⚠️ Copy this code before it disappears!\n📬 A copy has also been sent to your DMs.`)
                    );

                try {
                    const dmContainer = new ContainerBuilder()
                        .setAccentColor(0x00FF88)
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## 🎁 Apex Market Purchase Receipt`),
                            new TextDisplayBuilder().setContent(`**Item:** ${selectedItem.name}\n**Quantity:** ${quantity}\n**Reward Code:** \`${code}\``),
                            new TextDisplayBuilder().setContent(`\nRedeem this code in-game to receive your items!`),
                            new TextDisplayBuilder().setContent(`\n*This code was also sent in the server channel using an invisible ephemeral message that is only visible to you, so no one else can see it.*`)
                        );

                    await i.user.send({
                        components: [dmContainer],
                        flags: MessageFlags.IsComponentsV2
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
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`❌ Purchase cancelled.`)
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
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`❌ **Invalid Quantity**`),
                        new TextDisplayBuilder().setContent(`Please enter a valid number greater than 0.`)
                    );

                return await i.reply({
                    components: [errorContainer],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }

            quantity = quantityValue;
            const totalCost = selectedItem.cost * quantity;

            const confirmContainer = new ContainerBuilder()
                .setAccentColor(0x00D9FF)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 🛒 Confirm Purchase`),
                    new TextDisplayBuilder().setContent(`**Item:** ${selectedItem.name}\n**Quantity:** ${quantity}\n**Total Cost:** ${totalCost} CI\n\nProceed with this purchase?`)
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

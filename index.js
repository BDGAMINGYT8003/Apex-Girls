const { Client, GatewayIntentBits, Collection, REST, Routes } = require('discord.js');
const chalk = require('chalk');
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const { initDB, resetMonthlyData, getLeaderboard, generateRewardCode } = require('./database/db');

async function main() {
    console.log(chalk.cyan.bold('\n╔════════════════════════════════════════╗'));
    console.log(chalk.cyan.bold('║     APEX GIRLS DISCORD BOT v1.0        ║'));
    console.log(chalk.cyan.bold('╚════════════════════════════════════════╝\n'));

    initDB();
    console.log(chalk.green('✓ Database initialized'));

    const token = process.env.BOT_TOKEN;
    const clientId = process.env.CLIENT_ID;

    if (!token || !clientId) {
        throw new Error('BOT_TOKEN and CLIENT_ID must be set in environment variables');
    }

    console.log(chalk.green('✓ Discord credentials loaded'));

    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent,
            GatewayIntentBits.GuildMembers
        ]
    });

    client.commands = new Collection();

    const commandsPath = path.join(__dirname, 'commands');
    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

    console.log(chalk.yellow('\n📦 Loading commands...\n'));

    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);

        if ('data' in command && 'execute' in command) {
            client.commands.set(command.data.name, command);
            console.log(chalk.blue(`  ✓ Loaded: ${chalk.white.bold(command.data.name)}`));
        } else {
            console.log(chalk.red(`  ✗ Invalid command: ${file}`));
        }
    }

    const rest = new REST().setToken(token);

    try {
        console.log(chalk.yellow('\n🚀 Registering global slash commands...\n'));

        const commands = Array.from(client.commands.values()).map(cmd => cmd.data.toJSON());
        
        const data = await rest.put(
            Routes.applicationCommands(clientId),
            { body: commands }
        );

        console.log(chalk.green(`✓ Successfully registered ${data.length} global commands\n`));
    } catch (error) {
        console.error(chalk.red('✗ Error registering commands:'), error);
    }

    const eventsPath = path.join(__dirname, 'events');
    if (fs.existsSync(eventsPath)) {
        const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));

        console.log(chalk.yellow('📋 Loading events...\n'));

        for (const file of eventFiles) {
            const filePath = path.join(eventsPath, file);
            const event = require(filePath);

            if (event.once) {
                client.once(event.name, (...args) => event.execute(...args));
            } else {
                client.on(event.name, (...args) => event.execute(...args));
            }
            console.log(chalk.blue(`  ✓ Loaded event: ${chalk.white.bold(event.name)}`));
        }
    }

    cron.schedule('0 0 1 * *', async () => {
        console.log(chalk.magenta('\n🔄 Monthly reset triggered!\n'));
        
        client.guilds.cache.forEach(async (guild) => {
            const leaderboard = getLeaderboard(guild.id, 5);
            
            const rewards = [
                { rank: 1, quantity: 5, name: 'Starmap Echo x5' },
                { rank: 2, quantity: 4, name: 'Starmap Echo x4' },
                { rank: 3, quantity: 3, name: 'Starmap Echo x3' },
                { rank: 4, quantity: 2, name: 'Starmap Echo x2' },
                { rank: 5, quantity: 2, name: 'Starmap Echo x2' }
            ];

            for (let i = 0; i < Math.min(leaderboard.length, 5); i++) {
                const user = leaderboard[i];
                const reward = rewards[i];
                const code = generateRewardCode('starmap_echo', reward.quantity);

                try {
                    const discordUser = await client.users.fetch(user.userId);
                    await discordUser.send({
                        content: `🏆 **Congratulations!** You placed **#${reward.rank}** in last month's leaderboard!\n\nYour reward: **${reward.name}**\nReward Code: \`${code}\`\n\nRedeem this code in-game to claim your prize!`
                    });
                    console.log(chalk.green(`  ✓ Sent reward to ${discordUser.tag} (Rank ${reward.rank})`));
                } catch (error) {
                    console.log(chalk.red(`  ✗ Failed to send reward to user ${user.userId}`));
                }
            }

            resetMonthlyData(guild.id);
            console.log(chalk.green(`✓ Reset data for guild: ${guild.name}`));
        });
    }, {
        timezone: 'UTC'
    });

    client.once('ready', (c) => {
        console.log(chalk.green.bold(`\n✓ Bot is online as ${c.user.tag}!`));
        console.log(chalk.cyan(`\n🌐 Active in ${c.guilds.cache.size} server(s)\n`));
        console.log(chalk.gray('═'.repeat(50)));
    });

    client.on('interactionCreate', async (interaction) => {
        if (interaction.isChatInputCommand()) {
            const command = client.commands.get(interaction.commandName);

            if (!command) {
                console.error(chalk.red(`Command not found: ${interaction.commandName}`));
                return;
            }

            try {
                await command.execute(interaction);
            } catch (error) {
                console.error(chalk.red(`Error executing ${interaction.commandName}:`), error);
                
                const errorMessage = { 
                    content: '❌ An error occurred while executing this command!', 
                    ephemeral: true 
                };

                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp(errorMessage);
                } else {
                    await interaction.reply(errorMessage);
                }
            }
        }
    });

    await client.login(token);
}

main().catch(error => {
    console.error(chalk.red.bold('\n✗ Fatal Error:'), error);
    process.exit(1);
});

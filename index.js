const { Client, GatewayIntentBits, Collection, REST, Routes } = require('discord.js');
const chalk = require('chalk');
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const { initDB, resetMonthlyData, getLeaderboard, generateRewardCode } = require('./database/db');

let connectionSettings;

async function getAccessToken() {
    if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
        return connectionSettings.settings.access_token;
    }
    
    const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
    const xReplitToken = process.env.REPL_IDENTITY 
        ? 'repl ' + process.env.REPL_IDENTITY 
        : process.env.WEB_REPL_RENEWAL 
        ? 'depl ' + process.env.WEB_REPL_RENEWAL 
        : null;

    if (!xReplitToken) {
        throw new Error('X_REPLIT_TOKEN not found for repl/depl');
    }

    connectionSettings = await fetch(
        'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=discord',
        {
            headers: {
                'Accept': 'application/json',
                'X_REPLIT_TOKEN': xReplitToken
            }
        }
    ).then(res => res.json()).then(data => data.items?.[0]);

    const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

    if (!connectionSettings || !accessToken) {
        throw new Error('Discord not connected');
    }
    return accessToken;
}

async function main() {
    console.log(chalk.cyan.bold('\n╔════════════════════════════════════════╗'));
    console.log(chalk.cyan.bold('║     APEX GIRLS DISCORD BOT v1.0        ║'));
    console.log(chalk.cyan.bold('╚════════════════════════════════════════╝\n'));

    initDB();
    console.log(chalk.green('✓ Database initialized'));

    const token = await getAccessToken();
    console.log(chalk.green('✓ Discord token retrieved'));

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
            Routes.applicationCommands(connectionSettings.settings.application_id),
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

    client.once('ready', () => {
        console.log(chalk.green.bold(`\n✓ Bot is online as ${client.user.tag}!`));
        console.log(chalk.cyan(`\n🌐 Active in ${client.guilds.cache.size} server(s)\n`));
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

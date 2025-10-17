const { getUser, createUser, updateUser, getXPForNextLevel, getCITokensForLevel } = require('../database/db');

module.exports = {
    name: 'messageCreate',
    async execute(message) {
        if (message.author.bot) return;
        if (!message.guild) return;

        let user = getUser(message.guild.id, message.author.id);
        
        if (!user) {
            user = createUser(message.guild.id, message.author.id);
        }

        if (!user.onboarded) {
            return;
        }

        const now = Date.now();
        const cooldown = 60000;

        if (now - user.lastXPGain < cooldown) {
            return;
        }

        const messageLength = message.content.length;
        let xpGain = 1;

        if (messageLength > 100) {
            xpGain = 5;
        } else if (messageLength > 50) {
            xpGain = 3;
        } else if (messageLength > 20) {
            xpGain = 2;
        }

        const newXP = user.xp + xpGain;
        let newLevel = user.level;
        let leveledUp = false;
        let ciGained = 0;

        let xpNeeded = getXPForNextLevel(newLevel);
        let currentXP = newXP;

        while (currentXP >= xpNeeded) {
            currentXP -= xpNeeded;
            newLevel++;
            leveledUp = true;
            ciGained += getCITokensForLevel(newLevel);
            xpNeeded = getXPForNextLevel(newLevel);
        }

        const dailyCICap = 70;
        const today = new Date().toISOString().split('T')[0];
        let dailyCIEarned = user.dailyCIEarned || 0;
        let lastCIResetDate = user.lastCIResetDate || today;

        if (today !== lastCIResetDate) {
            dailyCIEarned = 0;
            lastCIResetDate = today;
        }

        if (dailyCIEarned + ciGained > dailyCICap) {
            ciGained = Math.max(0, dailyCICap - dailyCIEarned);
        }

        updateUser(message.guild.id, message.author.id, {
            xp: newXP,
            level: newLevel,
            ciTokens: user.ciTokens + ciGained,
            dailyCIEarned: dailyCIEarned + ciGained,
            lastCIResetDate: lastCIResetDate,
            lastXPGain: now
        });

        if (leveledUp && ciGained > 0) {
            try {
                await message.react('⬆️');
            } catch (error) {
                console.log('Could not react to message');
            }
        }
    }
};

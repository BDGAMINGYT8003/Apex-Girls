const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'data.json');

const MARKET_ITEMS = [
    { id: 'twilight_echo', name: 'Twilight Echo Permit x1', cost: 50, maxStock: 15, levelReq: 1 },
    { id: 'weapon_echo', name: 'Weapon Echo Permit x1', cost: 50, maxStock: 15, levelReq: 1 },
    { id: 'advanced_echo', name: 'Advanced Echo Permit x1', cost: 50, maxStock: 15, levelReq: 1 },
    { id: 'purifier_metal', name: 'Purifier Metal x100', cost: 30, maxStock: 20, levelReq: 1 },
    { id: 'ion_probes', name: 'Ion Probes x200', cost: 40, maxStock: 20, levelReq: 1 },
    { id: 'stellaris_exp', name: 'Stellaris EXP x10000', cost: 35, maxStock: 20, levelReq: 1 },
    { id: 'starmap_echo', name: 'Starmap Echo Permit x1', cost: 85, maxStock: 10, levelReq: 1 },
    { id: 'starsea_ticket', name: 'Starsea Ticket x1', cost: 100, maxStock: 10, levelReq: 1 },
    { id: 'diamond_box', name: 'Diamond Blind Box x1', cost: 100, maxStock: 15, levelReq: 1 },
    { id: 'red_2star_eqpt', name: 'Red 2-Star Eqpt. Selection x1', cost: 100, maxStock: 10, levelReq: 1 },
    { id: 'ssr_stellaris', name: 'SSR+ Stellaris Selection Box x1', cost: 400, maxStock: 2, levelReq: 11 },
    { id: 'lottery_ticket', name: 'Lottery Ticket', cost: 150, maxStock: -1, levelReq: 21 }
];

function initDB() {
    if (!fs.existsSync(DB_PATH)) {
        const initialData = {
            users: {},
            servers: {}
        };
        fs.writeFileSync(DB_PATH, JSON.stringify(initialData, null, 2));
    }
}

function readDB() {
    initDB();
    const data = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(data);
}

function writeDB(data) {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function getUserKey(guildId, userId) {
    return `${guildId}_${userId}`;
}

function getUser(guildId, userId) {
    const db = readDB();
    const key = getUserKey(guildId, userId);
    return db.users[key] || null;
}

function createUser(guildId, userId) {
    const db = readDB();
    const key = getUserKey(guildId, userId);
    
    const marketStock = {};
    MARKET_ITEMS.forEach(item => {
        marketStock[item.id] = item.maxStock === -1 ? -1 : item.maxStock;
    });
    
    db.users[key] = {
        userId,
        guildId,
        xp: 0,
        level: 0,
        ciTokens: 0,
        dailyCIEarned: 0,
        lastCIResetDate: new Date().toISOString().split('T')[0],
        onboarded: false,
        lastXPGain: 0,
        marketStock
    };
    
    writeDB(db);
    return db.users[key];
}

function updateUser(guildId, userId, updates) {
    const db = readDB();
    const key = getUserKey(guildId, userId);
    
    if (!db.users[key]) {
        createUser(guildId, userId);
    }
    
    db.users[key] = { ...db.users[key], ...updates };
    writeDB(db);
    return db.users[key];
}

function getUsersInGuild(guildId) {
    const db = readDB();
    const users = [];
    
    for (const [key, user] of Object.entries(db.users)) {
        if (user.guildId === guildId) {
            users.push(user);
        }
    }
    
    return users;
}

function getLeaderboard(guildId, limit = 10) {
    const users = getUsersInGuild(guildId);
    return users
        .sort((a, b) => b.xp - a.xp)
        .slice(0, limit);
}

function resetMonthlyData(guildId) {
    const db = readDB();
    
    for (const [key, user] of Object.entries(db.users)) {
        if (user.guildId === guildId) {
            const marketStock = {};
            MARKET_ITEMS.forEach(item => {
                marketStock[item.id] = item.maxStock === -1 ? -1 : item.maxStock;
            });
            
            db.users[key] = {
                ...user,
                xp: 0,
                level: 0,
                ciTokens: 0,
                dailyCIEarned: 0,
                lastCIResetDate: new Date().toISOString().split('T')[0],
                marketStock
            };
        }
    }
    
    writeDB(db);
}

function getXPForNextLevel(currentLevel) {
    return Math.floor(100 + (0.5 * currentLevel));
}

function getCITokensForLevel(newLevel) {
    return Math.floor(5 + (0.25 * (newLevel - 1)));
}

function generateRewardCode(item, quantity) {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `APEX-${random}-${timestamp}`.toUpperCase();
}

module.exports = {
    MARKET_ITEMS,
    initDB,
    getUser,
    createUser,
    updateUser,
    getUsersInGuild,
    getLeaderboard,
    resetMonthlyData,
    getXPForNextLevel,
    getCITokensForLevel,
    generateRewardCode
};

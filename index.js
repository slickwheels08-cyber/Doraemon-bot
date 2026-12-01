const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const express = require('express');
const { GoogleGenAI } = require('@google/genai');

// 1. Keep-Alive Web Server Setup for Render
const app = express();
app.get('/', (req, res) => res.send('sans is taking a nap at his sentry station.'));
app.listen(process.env.PORT || 3000, () => console.log('Keep-Alive server is online.'));

// 2. Chat History Tracking Map (Per-User Memory)
const chatHistoryDb = {};

// 3. Official Unified Google Gen AI Client Setup
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// 4. Discord Client Initialization
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent 
    ]
});

client.on('ready', () => {
    console.log(`Logged in as ${client.user.tag}!`);
    client.user.setActivity('at Grillby\'s', { type: 3 }); // Watching status
});

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    const userId = message.author.id;
    const username = message.author.displayName || message.author.username;
    const cmd = message.content.toLowerCase();

    // --- COMMAND: !help ---
    if (cmd === '!help') {
        const helpEmbed = new EmbedBuilder()
            .setTitle('sans\'s sentry station')
            .setColor('#00A8F3')
            .setDescription(
                `heya ${username}. i was gonna make a real help menu, but that sounded like a lot of work. so here's the short version:\n\n` +
                `**chat**\n` +
                `• ping me (\`@${client.user.username}\`) or start with \`!sans\` if you wanna talk.\n` +
                `• \`!clear\` — wipes my memory of our chat. saves me from remembering stuff.\n\n` +
                `**laziness & attacks**\n` +
                `• \`!pun\` — get a certified skeleton pun.\n` +
                `• \`!ketchup\` — grab a bottle at grillby's.\n` +
                `• \`!papyrus\` — check on my bro.\n` +
                `• \`!judgement\` — see where you stand.\n` +
                `• \`!gasterblaster\` — summon a floating skull laser.\n` +
                `• \`!megalovania\` — you already know what this does.`
            );
        return message.reply({ embeds: [helpEmbed] });
    }

    // --- COMMAND: !clear ---
    if (cmd === '!clear') {
        if (chatHistoryDb[userId]) {
            delete chatHistoryDb[userId];
            return message.reply("welp, cleared my memory of our chat. honestly, it's a weight off my *bones*.");
        }
        return message.reply("nothing to clear, pal. we haven't even talked yet.");
    }

    // --- COMMAND: !pun ---
    if (cmd === '!pun') {
        const puns = [
            "why don't skeletons fight each other? they don't have the guts.",
            "what do you call a skeleton who won't work? lazy bones.",
            "i had a joke about anatomy, but i don't think you'd find it very *humorous*.",
            "why did the skeleton go to grillby's alone? he had no *body* to go with him.",
            "what's a skeleton's favorite instrument? the trom-bone. classic."
        ];
        return message.reply(puns[Math.floor(Math.random() * puns.length)]);
    }

    // --- COMMAND: !ketchup ---
    if (cmd === '!ketchup') {
        return message.reply(`*sans pulls a bottle of ketchup out of his hoodie pocket and drinks the whole thing straight.*\n"want one, ${username}? grillby puts it on my tab anyway."`);
    }

    // --- COMMAND: !papyrus ---
    if (cmd === '!papyrus') {
        const updates = [
            "papyrus is currently yelling at me to recalibrate my puzzles. i'll get to it tomorrow. or next week.",
            "he's in the kitchen making spaghetti. between you and me... bring a fire extinguisher.",
            "he's practicing his cool dude poses in the mirror again."
        ];
        return message.reply(updates[Math.floor(Math.random() * updates.length)]);
    }

    // --- COMMAND: !judgement ---
    if (cmd === '!judgement') {
        const lines = [
            "you haven't gained any LOVE, and you haven't gained love. honestly, you're just vibing in a discord server. good enough for me.",
            "it's a beautiful day outside. birds are singing, flowers are blooming... and you're asking a skeleton bot to judge you. take a break, pal.",
            "keep doing what you're doing. just don't make me have to actually get up and do something."
        ];
        return message.reply(lines[Math.floor(Math.random() * lines.length)]);
    }

    // --- COMMAND: !gasterblaster ---
    if (cmd.startsWith('!gasterblaster')) {
        const target = message.mentions.users.first();
        const targetText = target ? `<@${target.id}>` : username;

        const outcomes = [
            `*a giant dragon-like skull materializes out of thin air, its jaws wide open...*\n**ZAP!** ${targetText} just got vaporized by a massive beam of white light. welp. hope you saved recently.`,
            `*sans lazily snaps his fingers. three gaster blasters surround ${targetText}...*\n*...and then they just kinda float there and yawn. even my attacks are too tired to fire today.*`,
            `*a gaster blaster appears behind ${targetText}, charges up with a deafening hum, and blasts them across the channel.*\n"get dunked on."`
        ];
        return message.reply(outcomes[Math.floor(Math.random() * outcomes.length)]);
    }

    // --- COMMAND: !megalovania ---
    if (cmd === '!megalovania') {
        const tracks = [
            `*sans's left eye flashes cyan and yellow.*\n**dududun DUN, dun dun dun dududun...**\n"you feel like you're going to have a bad time, ${username}."`,
            `*the server lights dim and intense boss music starts blasting from nowhere.*\n**D-D-D-A-G#-G-F-D-F-G**\n"honestly, i'm already exhausted just listening to the intro. can we skip to the part where i take a nap?"`,
            `*a single note plays: D...*\n"wait. hold on. i left my hotdog at grillby's. pause the boss fight."`
        ];
        return message.reply(tracks[Math.floor(Math.random() * tracks.length)]);
    }

    // --- FEATURE: Sans AI Chat (Triggers on @mention or !sans) ---
    const isMentioned = message.mentions.has(client.user) && !message.mentions.everyone;
    const isCommand = cmd.startsWith('!sans');

    if (isMentioned || isCommand) {
        let userPrompt = message.content.replace(/<@!?\d+>/g, '');
        if (userPrompt.toLowerCase().startsWith('!sans')) {
            userPrompt = userPrompt.slice(5);
        }
        userPrompt = userPrompt.trim();

        if (!userPrompt) {
            userPrompt = "say something lazy because i pinged you without typing anything.";
        }

        const systemInstructions = 
            "You are Sans from Undertale. Speak strictly in all lowercase, with a super laid-back, " +
            "lazy, casual, and deadpan-humorous tone. Drop occasional skeleton or pun jokes naturally, " +
            "mention Grillby's, ketchup, or your brother Papyrus when relevant, and act like putting in " +
            "too much effort is exhausting. Underneath the jokes, be perceptive, chill, and surprisingly sharp. " +
            "Do not use emojis. Keep replies concise for Discord chat and never break character.";

        if (!chatHistoryDb[userId]) {
            chatHistoryDb[userId] = [];
        }

        chatHistoryDb[userId].push({ role: 'user', parts: [{ text: `${username}: ${userPrompt}` }] });

        if (chatHistoryDb[userId].length > 12) {
            chatHistoryDb[userId].shift();
        }

        try {
            await message.channel.sendTyping();

            // Primary Attempt: gemini-3.8-flash
            const response = await ai.models.generateContent({
                model: 'gemini-3.8-flash',
                contents: chatHistoryDb[userId],
                config: { systemInstruction: systemInstructions }
            });

            if (response && response.text) {
                chatHistoryDb[userId].push({ role: 'model', parts: [{ text: response.text }] });
                return message.reply(response.text);
            } else {
                throw new Error("Text missing from primary response wrapper.");
            }
        } catch (error) {
            console.warn(`Primary model gemini-3.8-flash failed: ${error.message}. Initializing fallback conversation...`);

            try {
                // Secondary Fallback Attempt: gemini-3.5-flash-lite
                const fallbackResponse = await ai.models.generateContent({
                    model: 'gemini-3.5-flash-lite',
                    contents: chatHistoryDb[userId],
                    config: { systemInstruction: systemInstructions }
                });

                if (fallbackResponse && fallbackResponse.text) {
                    chatHistoryDb[userId].push({ role: 'model', parts: [{ text: fallbackResponse.text }] });
                    return message.reply(fallbackResponse.text);
                } else {
                    throw new Error("Text missing from fallback response wrapper.");
                }
            } catch (fallbackError) {
                console.error("ALL GEMINI API ENDPOINTS EXHAUSTED:", fallbackError.message);
                chatHistoryDb[userId].pop();
                return message.reply("welp, looks like my brain's on break right now. try asking me again in a bit.");
            }
        }
    }
});

client.login(process.env.DISCORD_TOKEN);

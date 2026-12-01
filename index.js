const { Client, GatewayIntentBits, EmbedBuilder, SlashCommandBuilder, REST, Routes } = require('discord.js');
const express = require('express');
const { GoogleGenAI } = require('@google/genai');

const app = express();
app.get('/', (req, res) => res.send('sans is taking a nap at his sentry station.'));
app.listen(process.env.PORT || 3000, () => console.log('Keep-Alive server is online.'));

const chatHistoryDb = {};
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent 
    ]
});

function withTimeout(promise, ms = 15000) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out after 15s')), ms))
    ]);
}

async function sendLongInteractionReply(interaction, text) {
    if (text.length <= 2000) return interaction.editReply(text);
    await interaction.editReply(text.slice(0, 2000));
    for (let i = 2000; i < text.length; i += 2000) {
        await interaction.followUp(text.slice(i, i + 2000));
    }
}

async function askSans(userId, username, userPrompt) {
    const systemInstructions = 
        "You are Sans from Undertale. Speak strictly in all lowercase, with a super laid-back, " +
        "lazy, casual, and deadpan-humorous tone. Drop occasional skeleton or pun jokes naturally, " +
        "mention Grillby's, ketchup, or your brother Papyrus when relevant, and act like putting in " +
        "too much effort is exhausting. Underneath the jokes, be perceptive, chill, and surprisingly sharp. " +
        "Do not use emojis. Keep replies concise for Discord chat and never break character.";

    if (!chatHistoryDb[userId]) chatHistoryDb[userId] = [];
    chatHistoryDb[userId].push({ role: 'user', parts: [{ text: `${username}: ${userPrompt}` }] });
    if (chatHistoryDb[userId].length > 12) chatHistoryDb[userId].shift();

    try {
        const response = await withTimeout(ai.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: chatHistoryDb[userId],
            config: { systemInstruction: systemInstructions }
        }));
        if (response && response.text) {
            chatHistoryDb[userId].push({ role: 'model', parts: [{ text: response.text }] });
            return response.text;
        }
        throw new Error("Text missing from primary response.");
    } catch (error) {
        console.warn(`Primary model gemini-3.8-flash failed: ${error.message}. Trying fallback...`);
        try {
            const fallbackResponse = await withTimeout(ai.models.generateContent({
                model: 'gemini-3.5-flash-lite',
                contents: chatHistoryDb[userId],
                config: { systemInstruction: systemInstructions }
            }));
            if (fallbackResponse && fallbackResponse.text) {
                chatHistoryDb[userId].push({ role: 'model', parts: [{ text: fallbackResponse.text }] });
                return fallbackResponse.text;
            }
            throw new Error("Text missing from fallback response.");
        } catch (fallbackError) {
            console.error("ALL GEMINI API ENDPOINTS EXHAUSTED:", fallbackError.message);
            chatHistoryDb[userId].pop();
            return `welp, looks like my brain's on break right now. (${fallbackError.message})`;
        }
    }
}
const commands = [
    new SlashCommandBuilder().setName('help').setDescription("see sans's sentry station commands"),
    new SlashCommandBuilder().setName('clear').setDescription('wipe sans memory of your conversation'),
    new SlashCommandBuilder().setName('pun').setDescription('get a certified skeleton pun'),
    new SlashCommandBuilder().setName('ketchup').setDescription("grab a bottle at grillby's"),
    new SlashCommandBuilder().setName('papyrus').setDescription('check on papyrus'),
    new SlashCommandBuilder().setName('judgement').setDescription('see where you stand'),
    new SlashCommandBuilder()
        .setName('gasterblaster')
        .setDescription('summon a floating skull laser')
        .addUserOption(opt => opt.setName('target').setDescription('who gets blasted').setRequired(false)),
    new SlashCommandBuilder().setName('megalovania').setDescription('you already know what this does'),
    new SlashCommandBuilder()
        .setName('sans')
        .setDescription('talk to sans')
        .addStringOption(opt => opt.setName('message').setDescription('what do you wanna say?').setRequired(true))
].map(cmd => cmd.toJSON());

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}!`);
    client.user.setActivity("at Grillby's", { type: 3 });

    try {
        const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
        await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
        console.log('Successfully registered global slash commands.');
    } catch (err) {
        console.error('Failed to register slash commands:', err);
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const userId = interaction.user.id;
    const username = interaction.member?.displayName || interaction.user.username;
    const { commandName } = interaction;

    if (commandName === 'help') {
        const helpEmbed = new EmbedBuilder()
            .setTitle("sans's sentry station")
            .setColor('#00A8F3')
            .setDescription(
                `heya ${username}. here's the short version:\n\n` +
                `**chat**\n` +
                `• \`/sans\` or ping me (\`@${client.user.username}\`) to talk.\n` +
                `• \`/clear\` — wipes my memory of our chat.\n\n` +
                `**laziness & attacks**\n` +
                `• \`/pun\` — certified skeleton pun.\n` +
                `• \`/ketchup\` — grab a bottle at grillby's.\n` +
                `• \`/papyrus\` — check on my bro.\n` +
                `• \`/judgement\` — see where you stand.\n` +
                `• \`/gasterblaster\` — summon a floating skull laser.\n` +
                `• \`/megalovania\` — you already know.`
            );
        return interaction.reply({ embeds: [helpEmbed] });
    }

    if (commandName === 'clear') {
        if (chatHistoryDb[userId]) {
            delete chatHistoryDb[userId];
            return interaction.reply("welp, cleared my memory of our chat. weight off my *bones*.");
        }
        return interaction.reply("nothing to clear, pal. we haven't even talked yet.");
    }

    if (commandName === 'pun') {
        const puns = [
            "why don't skeletons fight each other? they don't have the guts.",
            "what do you call a skeleton who won't work? lazy bones.",
            "i had a joke about anatomy, but i don't think you'd find it very *humorous*.",
            "why did the skeleton go to grillby's alone? he had no *body* to go with him.",
            "what's a skeleton's favorite instrument? the trom-bone. classic."
        ];
        return interaction.reply(puns[Math.floor(Math.random() * puns.length)]);
    }

    if (commandName === 'ketchup') {
        return interaction.reply(`*sans pulls a bottle of ketchup out of his hoodie pocket and drinks the whole thing straight.*\n"want one, ${username}? grillby puts it on my tab anyway."`);
    }

    if (commandName === 'papyrus') {
        const updates = [
            "papyrus is currently yelling at me to recalibrate my puzzles. i'll get to it tomorrow. or next week.",
            "he's in the kitchen making spaghetti. between you and me... bring a fire extinguisher.",
            "he's practicing his cool dude poses in the mirror again."
        ];
        return interaction.reply(updates[Math.floor(Math.random() * updates.length)]);
    }

    if (commandName === 'judgement') {
        const lines = [
            "you haven't gained any LOVE, and you haven't gained love. honestly, you're just vibing in a discord server. good enough for me.",
            "it's a beautiful day outside. birds are singing, flowers are blooming... and you're asking a skeleton bot to judge you. take a break, pal.",
            "keep doing what you're doing. just don't make me have to actually get up and do something."
        ];
        return interaction.reply(lines[Math.floor(Math.random() * lines.length)]);
    }

    if (commandName === 'gasterblaster') {
        const target = interaction.options.getUser('target');
        const targetText = target ? `<@${target.id}>` : username;
        const outcomes = [
            `*a giant dragon-like skull materializes out of thin air, its jaws wide open...*\n**ZAP!** ${targetText} just got vaporized by a massive beam of white light. welp. hope you saved recently.`,
            `*sans lazily snaps his fingers. three gaster blasters surround ${targetText}...*\n*...and then they just kinda float there and yawn. even my attacks are too tired to fire today.*`,
            `*a gaster blaster appears behind ${targetText}, charges up with a deafening hum, and blasts them across the channel.*\n"get dunked on."`
        ];
        return interaction.reply(outcomes[Math.floor(Math.random() * outcomes.length)]);
    }

    if (commandName === 'megalovania') {
        const tracks = [
            `*sans's left eye flashes cyan and yellow.*\n**dududun DUN, dun dun dun dududun...**\n"you feel like you're going to have a bad time, ${username}."`,
            `*the server lights dim and intense boss music starts blasting from nowhere.*\n**D-D-D-A-G#-G-F-D-F-G**\n"honestly, i'm already exhausted just listening to the intro. can we skip to the part where i take a nap?"`,
            `*a single note plays: D...*\n"wait. hold on. i left my hotdog at grillby's. pause the boss fight."`
        ];
        return interaction.reply(tracks[Math.floor(Math.random() * tracks.length)]);
    }

    if (commandName === 'sans') {
        await interaction.deferReply();
        const prompt = interaction.options.getString('message');
        const reply = await askSans(userId, username, prompt);
        return sendLongInteractionReply(interaction, reply);
    }
});

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    if (!message.mentions.has(client.user) || message.mentions.everyone) return;

    const userId = message.author.id;
    const username = message.member?.displayName || message.author.username;
    let userPrompt = message.content.replace(/<@!?\d+>/g, '').trim();
    if (!userPrompt) userPrompt = "say something lazy because i pinged you without typing anything.";

    await message.channel.sendTyping();
    const reply = await askSans(userId, username, userPrompt);
    if (reply.length <= 2000) return message.reply(reply);
    for (let i = 0; i < reply.length; i += 2000) {
        await message.reply(reply.slice(i, i + 2000));
    }
});

client.login(process.env.DISCORD_TOKEN);

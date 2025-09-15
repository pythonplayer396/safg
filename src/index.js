require('dotenv').config();
const { Client, GatewayIntentBits, Collection, REST, Routes } = require('discord.js');
const mongoose = require('mongoose');
const logger = require('./utils/logger');

// Create client
const client = new Client({ 
  intents: [
    GatewayIntentBits.Guilds, 
    GatewayIntentBits.GuildMessages, 
    GatewayIntentBits.MessageContent
  ] 
});

// Collections for commands and interactions
client.commands = new Collection();

// Load commands
const carrySetupCommand = require('./commands/carrysetup');
const cPointsCommand = require('./commands/cpoints');

client.commands.set('carrysetup', carrySetupCommand);
client.commands.set('cpoints', cPointsCommand);

// Load interaction handlers
const buttonHandler = require('./interactions/buttons');
const modalHandler = require('./interactions/modals');

// Register slash commands
async function registerCommands() {
  const commands = [
    {
      name: 'carrysetup',
      description: 'Set up the carry service bot configuration',
      options: [
        {
          name: 'bot_access_role',
          description: 'Role that can manage the bot',
          type: 8, // ROLE
          required: true
        },
        {
          name: 'carrier_role',
          description: 'Role for carriers',
          type: 8, // ROLE
          required: true
        },
        {
          name: 'dungeon_category',
          description: 'Category for dungeon tickets',
          type: 7, // CHANNEL
          required: true
        },
        {
          name: 'slayer_category',
          description: 'Category for slayer tickets',
          type: 7, // CHANNEL
          required: true
        },
        {
          name: 'approval_request_channel',
          description: 'Channel for approval requests',
          type: 7, // CHANNEL
          required: true
        },
        {
          name: 'approved_channel',
          description: 'Channel for approved requests',
          type: 7, // CHANNEL
          required: true
        },
        {
          name: 'declined_channel',
          description: 'Channel for declined requests',
          type: 7, // CHANNEL
          required: true
        },
        {
          name: 'transcript_channel',
          description: 'Channel for ticket transcripts',
          type: 7, // CHANNEL
          required: true
        },
        {
          name: 'manager_role',
          description: 'Role that can approve/decline requests',
          type: 8, // ROLE
          required: true
        }
      ]
    },
    {
      name: 'cpoints',
      description: 'Check carrier points',
      options: [
        {
          name: 'user',
          description: 'User to check points for (optional)',
          type: 6, // USER
          required: false
        }
      ]
    }
  ];

  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

  try {
    logger.info('Started refreshing application (/) commands.');

    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands },
    );

    logger.info('Successfully reloaded application (/) commands.');
  } catch (error) {
    logger.error('Error registering commands:', error);
  }
}

// Event handlers
client.once('ready', async () => {
  logger.info(`Logged in as: ${client.user.tag}`);
  await registerCommands();
});

client.on('interactionCreate', async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (command) {
        await command.execute(interaction);
      }
    } else if (interaction.isButton()) {
      await buttonHandler.execute(interaction);
    } else if (interaction.isModalSubmit()) {
      await modalHandler.execute(interaction);
    }
  } catch (error) {
    logger.error('Error handling interaction:', error);
    
    const errorMessage = 'There was an error while executing this command!';
    
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: errorMessage, ephemeral: true });
    } else {
      await interaction.reply({ content: errorMessage, ephemeral: true });
    }
  }
});

// Initialize bot
async function init() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/carryservicebot');
    logger.info('Connected to MongoDB');

    // Login to Discord
    await client.login(process.env.DISCORD_TOKEN);
  } catch (error) {
    logger.error('Failed to initialize bot:', error);
    process.exit(1);
  }
}

init().catch(console.error);
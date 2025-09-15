const { PermissionFlagsBits, ChannelType } = require('discord.js');
const Config = require('../models/Config');
const { createPanelEmbed, createSuccessEmbed, createErrorEmbed } = require('../utils/embeds');
const logger = require('../utils/logger');

module.exports = {
  name: 'carrysetup',
  description: 'Set up the carry service bot configuration',
  
  async execute(interaction) {
    try {
      const guild = interaction.guild;
      const member = interaction.member;
      
      // Check permissions
      if (!member.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({
          embeds: [createErrorEmbed('You need Manage Guild permissions to use this command.')],
          ephemeral: true
        });
      }

      // Get all the options
      const botAccessRole = interaction.options.getRole('bot_access_role');
      const carrierRole = interaction.options.getRole('carrier_role');
      const dungeonCategory = interaction.options.getChannel('dungeon_category');
      const slayerCategory = interaction.options.getChannel('slayer_category');
      const approvalRequestChannel = interaction.options.getChannel('approval_request_channel');
      const approvedChannel = interaction.options.getChannel('approved_channel');
      const declinedChannel = interaction.options.getChannel('declined_channel');
      const transcriptChannel = interaction.options.getChannel('transcript_channel');
      const managerRole = interaction.options.getRole('manager_role');

      // Validate categories
      if (dungeonCategory.type !== ChannelType.GuildCategory) {
        return interaction.reply({
          embeds: [createErrorEmbed('Dungeon category must be a category channel.')],
          ephemeral: true
        });
      }
      
      if (slayerCategory.type !== ChannelType.GuildCategory) {
        return interaction.reply({
          embeds: [createErrorEmbed('Slayer category must be a category channel.')],
          ephemeral: true
        });
      }

      // Update or create config
      const config = await Config.findOneAndUpdate(
        { guildId: guild.id },
        {
          guildId: guild.id,
          botAccessRoleId: botAccessRole.id,
          carrierRoleId: carrierRole.id,
          dungeonCategoryId: dungeonCategory.id,
          slayerCategoryId: slayerCategory.id,
          approvalRequestChannelId: approvalRequestChannel.id,
          approvedChannelId: approvedChannel.id,
          declinedChannelId: declinedChannel.id,
          transcriptChannelId: transcriptChannel.id,
          managerRoleId: managerRole.id,
          updatedAt: new Date()
        },
        { 
          upsert: true, 
          new: true,
          setDefaultsOnInsert: true
        }
      );

      // Post or update panel message
      const panelContent = createPanelEmbed();
      let panelMessage;
      
      if (config.panelMessageId) {
        try {
          panelMessage = await interaction.channel.messages.fetch(config.panelMessageId);
          await panelMessage.edit(panelContent);
        } catch (error) {
          // Message not found, create new one
          panelMessage = await interaction.channel.send(panelContent);
          config.panelMessageId = panelMessage.id;
          await config.save();
        }
      } else {
        panelMessage = await interaction.channel.send(panelContent);
        config.panelMessageId = panelMessage.id;
        await config.save();
      }

      // Send confirmation
      const confirmEmbed = createSuccessEmbed(
        `Configuration saved successfully!\n\n` +
        `**Bot Access Role:** ${botAccessRole}\n` +
        `**Carrier Role:** ${carrierRole}\n` +
        `**Dungeon Category:** ${dungeonCategory}\n` +
        `**Slayer Category:** ${slayerCategory}\n` +
        `**Approval Channel:** ${approvalRequestChannel}\n` +
        `**Approved Channel:** ${approvedChannel}\n` +
        `**Declined Channel:** ${declinedChannel}\n` +
        `**Transcript Channel:** ${transcriptChannel}\n` +
        `**Manager Role:** ${managerRole}\n\n` +
        `Panel message posted/updated in this channel.`
      );

      await interaction.reply({ embeds: [confirmEmbed], ephemeral: true });

      logger.info(`Guild ${guild.id} configuration updated by ${member.user.tag}`);

    } catch (error) {
      logger.error('Error in carrysetup command:', error);
      await interaction.reply({
        embeds: [createErrorEmbed('An error occurred while setting up the configuration.')],
        ephemeral: true
      });
    }
  }
};
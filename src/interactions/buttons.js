const { ModalBuilder, TextInputBuilder, ActionRowBuilder, TextInputStyle } = require('discord.js');
const Config = require('../models/Config');
const { createErrorEmbed, createTicketEmbed, createSuccessEmbed } = require('../utils/embeds');
const { createTicketChannel, hasActiveTicket, createTicket, claimTicket, getTicketById, closeTicketAtomic } = require('../services/ticketService');
const { validateDungeonFloor, validateDungeonTier, validateDungeonQuantity, validateSlayerQuantity } = require('../utils/validators');
const logger = require('../utils/logger');

module.exports = {
  async execute(interaction) {
    try {
      const [action, ...params] = interaction.customId.split(':');
      
      switch (action) {
        case 'open_ticket':
          await handleOpenTicket(interaction, params[0]);
          break;
          
        case 'claim_ticket':
          await handleClaimTicket(interaction, params[0]);
          break;
          
        case 'carried_ticket':
          await handleCarriedTicket(interaction, params[0]);
          break;
          
        case 'close_ticket':
          await handleCloseTicket(interaction, params[0]);
          break;
          
        case 'approve_request':
          await handleApproveRequest(interaction, params[0]);
          break;
          
        case 'decline_request':
          await handleDeclineRequest(interaction, params[0]);
          break;
          
        default:
          await interaction.reply({
            embeds: [createErrorEmbed('Unknown button interaction.')],
            ephemeral: true
          });
      }
    } catch (error) {
      logger.error('Error handling button interaction:', error);
      
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          embeds: [createErrorEmbed('An error occurred while processing your request.')],
          ephemeral: true
        });
      }
    }
  }
};

async function handleOpenTicket(interaction, ticketType) {
  // Get guild configuration
  const config = await Config.findOne({ guildId: interaction.guild.id });
  if (!config) {
    return interaction.reply({
      embeds: [createErrorEmbed('Bot needs setup. Ask an admin to run /carrysetup.')],
      ephemeral: true
    });
  }

  // Check if user already has an active ticket of this type
  if (await hasActiveTicket(interaction.guild.id, interaction.user.id, ticketType)) {
    return interaction.reply({
      embeds: [createErrorEmbed(`You already have an active ${ticketType} ticket. Please complete or close it first.`)],
      ephemeral: true
    });
  }

  // Create modal for ticket details
  const modal = new ModalBuilder()
    .setCustomId(`ticket_form:${ticketType}:${interaction.user.id}`)
    .setTitle(`${ticketType.charAt(0).toUpperCase() + ticketType.slice(1)} Carry Details`);

  if (ticketType === 'dungeon') {
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('ign')
          .setLabel('In-game Username')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(16)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('floor')
          .setLabel('Which floor (F1-F7 or M1-M7)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setPlaceholder('e.g., F7 or M5')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('tier')
          .setLabel('Which tier (S or S+)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setPlaceholder('S or S+')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('quantity')
          .setLabel('Quantity (1-10)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setPlaceholder('1')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('notes')
          .setLabel('Additional notes (optional)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(false)
          .setMaxLength(500)
      )
    );
  } else if (ticketType === 'slayer') {
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('ign')
          .setLabel('In-game Username')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(16)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('slayer')
          .setLabel('Slayer type (e.g., Revenant Horror)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setPlaceholder('Revenant Horror, Tarantula Broodfather, etc.')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('tier')
          .setLabel('Which tier (T1-T5)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setPlaceholder('T1, T2, T3, T4, or T5')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('quantity')
          .setLabel('Quantity (1-20)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setPlaceholder('1')
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('notes')
          .setLabel('Additional notes (optional)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(false)
          .setMaxLength(500)
      )
    );
  }

  await interaction.showModal(modal);
}

async function handleClaimTicket(interaction, ticketId) {
  const config = await Config.findOne({ guildId: interaction.guild.id });
  if (!config) {
    return interaction.reply({
      embeds: [createErrorEmbed('Bot configuration not found.')],
      ephemeral: true
    });
  }

  // Check if user has carrier role
  const member = interaction.member;
  if (!member.roles.cache.has(config.carrierRoleId)) {
    return interaction.reply({
      embeds: [createErrorEmbed('You need the Carrier role to claim tickets.')],
      ephemeral: true
    });
  }

  // Attempt atomic claim
  const ticket = await claimTicket(ticketId, interaction.user.id);
  
  if (!ticket) {
    // Check current claimer
    const currentTicket = await getTicketById(ticketId);
    if (currentTicket && currentTicket.claimerId) {
      return interaction.reply({
        content: `Already claimed by <@${currentTicket.claimerId}>`,
        ephemeral: true
      });
    }
    
    return interaction.reply({
      embeds: [createErrorEmbed('Could not claim ticket - it may no longer be available.')],
      ephemeral: true
    });
  }

  // Update the ticket embed in the channel
  const channel = interaction.guild.channels.cache.get(ticket.channelId);
  if (channel) {
    const updatedEmbed = createTicketEmbed(ticket, ticket.claimerId);
    
    // Find and edit the original ticket message
    const messages = await channel.messages.fetch({ limit: 10 });
    const ticketMessage = messages.find(msg => 
      msg.author.bot && 
      msg.embeds[0]?.title?.includes('Carry Ticket')
    );
    
    if (ticketMessage) {
      await ticketMessage.edit(updatedEmbed);
    }
    
    // Send claim notification in channel
    await channel.send(`🎯 Ticket claimed by <@${interaction.user.id}>!`);
  }

  await interaction.reply({
    embeds: [createSuccessEmbed(`Successfully claimed ticket ${ticketId}!`)],
    ephemeral: true
  });
}

async function handleCarriedTicket(interaction, ticketId) {
  const config = await Config.findOne({ guildId: interaction.guild.id });
  if (!config) {
    return interaction.reply({
      embeds: [createErrorEmbed('Bot configuration not found.')],
      ephemeral: true
    });
  }

  // Get the ticket
  const ticket = await getTicketById(ticketId);
  if (!ticket) {
    return interaction.reply({
      embeds: [createErrorEmbed('Ticket not found.')],
      ephemeral: true
    });
  }

  // Check if user has permission (must be claimer or have carrier role)
  const member = interaction.member;
  const isCarrier = member.roles.cache.has(config.carrierRoleId);
  const isClaimer = ticket.claimerId === interaction.user.id;
  
  if (!isCarrier && !isClaimer) {
    return interaction.reply({
      embeds: [createErrorEmbed('You need to be the claimer or have the Carrier role to submit carries.')],
      ephemeral: true
    });
  }

  // Check ticket status
  if (ticket.status !== 'claimed') {
    return interaction.reply({
      embeds: [createErrorEmbed('This ticket must be claimed before submitting completion.')],
      ephemeral: true
    });
  }

  // Create completion modal
  const modal = new ModalBuilder()
    .setCustomId(`carry_completion:${ticketId}`)
    .setTitle('Carry Completion Details');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('completed_quantity')
        .setLabel('Completed Quantity')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setValue(ticket.details.quantity?.toString() || '1')
        .setPlaceholder('Number of runs completed')
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('summary')
        .setLabel('Summary')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setValue(`${ticket.details.floorOrSlayer} x${ticket.details.quantity}`)
        .setMaxLength(200)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('proof_urls')
        .setLabel('Proof URLs (optional, one per line)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false)
        .setPlaceholder('https://example.com/screenshot1\nhttps://example.com/screenshot2')
        .setMaxLength(500)
    )
  );

  await interaction.showModal(modal);
}

async function handleCloseTicket(interaction, ticketId) {
  await interaction.deferReply({ ephemeral: true });

  try {
    const { generateTranscript, createTranscriptFile } = require('../utils/transcriptGenerator');
    const Transcript = require('../models/Transcript');

    // Get guild configuration
    const config = await Config.findOne({ guildId: interaction.guild.id });
    if (!config) {
      return interaction.editReply({
        embeds: [createErrorEmbed('Bot configuration not found.')]
      });
    }

    // Validate required config fields
    const missingFields = [];
    if (!config.carrierRoleId) missingFields.push('carrierRoleId');
    if (!config.managerRoleId) missingFields.push('managerRoleId');
    
    if (missingFields.length > 0) {
      logger.warn(`Missing config fields for guild ${interaction.guild.id}: ${missingFields.join(', ')}`);
    }

    // Get the ticket
    const ticket = await getTicketById(ticketId);
    if (!ticket) {
      return interaction.editReply({
        embeds: [createErrorEmbed('Ticket not found.')]
      });
    }

    // Check permissions - requester, carrier role, or manager role can close
    const member = interaction.member;
    const isRequester = ticket.requesterId === interaction.user.id;
    const isCarrier = config.carrierRoleId ? member.roles.cache.has(config.carrierRoleId) : false;
    const isManager = config.managerRoleId ? member.roles.cache.has(config.managerRoleId) : false;
    
    if (!isRequester && !isCarrier && !isManager) {
      return interaction.editReply({
        embeds: [createErrorEmbed('You need to be the ticket creator, have Carrier role, or Manager role to close tickets.')]
      });
    }

    // Attempt atomic closure - prevents duplicate closures
    const closedTicket = await closeTicketAtomic(ticketId, interaction.user.id);
    if (!closedTicket) {
      return interaction.editReply({
        embeds: [createErrorEmbed('This ticket is already closed or could not be closed.')]
      });
    }

    // Get the ticket channel
    const channel = interaction.guild.channels.cache.get(ticket.channelId);
    if (!channel) {
      logger.warn(`Channel ${ticket.channelId} not found for closed ticket ${ticketId}`);
      return interaction.editReply({
        embeds: [createSuccessEmbed(`✅ Ticket ${ticketId} has been closed, but the channel was not found.`)]
      });
    }

    // Track transcript operations - these should not fail the closure
    let transcriptSuccess = false;
    let transcriptError = null;

    try {
      // Generate and save transcript
      const transcriptText = await generateTranscript(channel);
      
      const transcript = new Transcript({
        guildId: interaction.guild.id,
        ticketId: ticketId,
        channelId: ticket.channelId,
        transcriptText
      });
      await transcript.save();

      // Attempt to send transcript to transcript channel (non-blocking)
      if (config.transcriptChannelId) {
        try {
          const transcriptChannel = await interaction.guild.channels.fetch(config.transcriptChannelId);
          if (transcriptChannel) {
            const { filename, buffer } = createTranscriptFile(transcriptText, ticketId);
            
            const transcriptEmbed = createSuccessEmbed(
              `**📋 Ticket Transcript**\n\n` +
              `**Ticket ID:** ${ticketId}\n` +
              `**Channel:** #${channel.name}\n` +
              `**Requester:** <@${ticket.requesterId}>\n` +
              `**Claimer:** ${ticket.claimerId ? `<@${ticket.claimerId}>` : 'None'}\n` +
              `**Status:** ${ticket.status}\n` +
              `**Closed by:** <@${interaction.user.id}>\n` +
              `**Closed at:** ${new Date().toLocaleString()}`
            );
            
            await transcriptChannel.send({
              embeds: [transcriptEmbed],
              files: [{
                attachment: buffer,
                name: filename
              }]
            });
            transcriptSuccess = true;
          } else {
            transcriptError = 'Transcript channel not found';
          }
        } catch (error) {
          transcriptError = `Failed to send to transcript channel: ${error.message}`;
          logger.error('Error sending transcript to channel:', error);
        }
      } else {
        transcriptError = 'No transcript channel configured';
      }

    } catch (error) {
      transcriptError = `Failed to generate transcript: ${error.message}`;
      logger.error('Error generating transcript:', error);
    }

    // Improved channel locking - lock for all users except managers and bot
    try {
      // Remove SendMessages for @everyone
      await channel.permissionOverwrites.edit(interaction.guild.roles.everyone.id, {
        SendMessages: false,
        ViewChannel: false
      });

      // Remove SendMessages for requester specifically
      await channel.permissionOverwrites.edit(ticket.requesterId, {
        SendMessages: false,
        ViewChannel: true // Keep view so they can see the closure message
      });

      // Remove SendMessages for carriers if configured
      if (config.carrierRoleId) {
        await channel.permissionOverwrites.edit(config.carrierRoleId, {
          SendMessages: false,
          ViewChannel: true
        });
      }

      // Ensure managers can still send messages if configured
      if (config.managerRoleId) {
        await channel.permissionOverwrites.edit(config.managerRoleId, {
          SendMessages: true,
          ViewChannel: true
        });
      }

      // Ensure bot can still send messages
      await channel.permissionOverwrites.edit(interaction.guild.client.user.id, {
        SendMessages: true,
        ViewChannel: true,
        ManageMessages: true,
        EmbedLinks: true
      });

      // Send closure notification in the channel
      await channel.send({
        embeds: [createSuccessEmbed(
          `🔒 **Ticket Closed**\n\n` +
          `This ticket has been closed by <@${interaction.user.id}>.\n` +
          `${transcriptSuccess ? '📋 Transcript saved successfully.' : `⚠️ Transcript: ${transcriptError}`}\n\n` +
          `*Channel permissions have been locked.*`
        )]
      });

    } catch (error) {
      logger.error('Error locking channel permissions:', error);
      // Still continue - channel locking failure shouldn't break closure
    }

    // Build success response
    let responseMessage = `✅ Ticket ${ticketId} has been successfully closed!\n\n`;
    
    if (transcriptSuccess) {
      responseMessage += `📋 Transcript saved and sent to transcript channel\n`;
    } else {
      responseMessage += `⚠️ Transcript: ${transcriptError}\n`;
    }
    
    responseMessage += `🔒 Channel permissions locked\n\n`;
    responseMessage += `The ticket channel will remain visible for reference.`;

    // Respond to the user
    await interaction.editReply({
      embeds: [createSuccessEmbed(responseMessage)]
    });

    logger.info(`Ticket ${ticketId} closed by user ${interaction.user.id}${transcriptSuccess ? '' : ` (transcript warning: ${transcriptError})`}`);

  } catch (error) {
    logger.error('Error closing ticket:', error);
    await interaction.editReply({
      embeds: [createErrorEmbed('Failed to close ticket. Please try again or contact an administrator.')]
    });
  }
}

async function handleApproveRequest(interaction, requestId) {
  const config = await Config.findOne({ guildId: interaction.guild.id });
  if (!config) {
    return interaction.reply({
      embeds: [createErrorEmbed('Bot configuration not found.')],
      ephemeral: true
    });
  }

  // Check if user has manager role
  const member = interaction.member;
  if (!member.roles.cache.has(config.managerRoleId)) {
    return interaction.reply({
      embeds: [createErrorEmbed('You need the Manager role to approve requests.')],
      ephemeral: true
    });
  }

  // Get the approval request
  const { getApprovalRequestById } = require('../services/approvalService');
  const request = await getApprovalRequestById(requestId);
  if (!request) {
    return interaction.reply({
      embeds: [createErrorEmbed('Approval request not found.')],
      ephemeral: true
    });
  }

  // Check if already processed
  if (request.status !== 'pending') {
    return interaction.reply({
      embeds: [createErrorEmbed(`This request has already been ${request.status}.`)],
      ephemeral: true
    });
  }

  // Prevent self-approval
  if (request.claimerId === interaction.user.id) {
    return interaction.reply({
      embeds: [createErrorEmbed('You cannot approve your own carry request.')],
      ephemeral: true
    });
  }

  // Show approval reason modal
  const modal = new ModalBuilder()
    .setCustomId(`approval_reason:approve:${requestId}`)
    .setTitle('Approval Reason');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('reason')
        .setLabel('Approval reason (optional)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false)
        .setPlaceholder('Good carry, all requirements met.')
        .setMaxLength(300)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('points_override')
        .setLabel('Points override (leave blank for calculated)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setPlaceholder(`Default: ${request.pointsToAward}`)
    )
  );

  await interaction.showModal(modal);
}

async function handleDeclineRequest(interaction, requestId) {
  const config = await Config.findOne({ guildId: interaction.guild.id });
  if (!config) {
    return interaction.reply({
      embeds: [createErrorEmbed('Bot configuration not found.')],
      ephemeral: true
    });
  }

  // Check if user has manager role
  const member = interaction.member;
  if (!member.roles.cache.has(config.managerRoleId)) {
    return interaction.reply({
      embeds: [createErrorEmbed('You need the Manager role to decline requests.')],
      ephemeral: true
    });
  }

  // Get the approval request
  const { getApprovalRequestById } = require('../services/approvalService');
  const request = await getApprovalRequestById(requestId);
  if (!request) {
    return interaction.reply({
      embeds: [createErrorEmbed('Approval request not found.')],
      ephemeral: true
    });
  }

  // Check if already processed
  if (request.status !== 'pending') {
    return interaction.reply({
      embeds: [createErrorEmbed(`This request has already been ${request.status}.`)],
      ephemeral: true
    });
  }

  // Show decline reason modal
  const modal = new ModalBuilder()
    .setCustomId(`approval_reason:decline:${requestId}`)
    .setTitle('Decline Reason');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('reason')
        .setLabel('Decline reason (required)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setPlaceholder('Insufficient proof, requirements not met, etc.')
        .setMaxLength(300)
    )
  );

  await interaction.showModal(modal);
}
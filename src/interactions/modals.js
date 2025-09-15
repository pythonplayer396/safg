const Config = require('../models/Config');
const { createErrorEmbed, createTicketEmbed, createSuccessEmbed } = require('../utils/embeds');
const { createTicketChannel, createTicket } = require('../services/ticketService');
const { 
  validateDungeonFloor, 
  validateDungeonTier, 
  validateDungeonQuantity, 
  validateSlayerName, 
  validateSlayerTier, 
  validateSlayerQuantity 
} = require('../utils/validators');
const logger = require('../utils/logger');

module.exports = {
  async execute(interaction) {
    try {
      const [action, ...params] = interaction.customId.split(':');
      
      switch (action) {
        case 'ticket_form':
          await handleTicketForm(interaction, params[0], params[1]);
          break;
          
        case 'carry_completion':
          await handleCarryCompletion(interaction, params[0]);
          break;
          
        case 'approval_reason':
          await handleApprovalReason(interaction, params[0], params[1]);
          break;
          
        default:
          await interaction.reply({
            embeds: [createErrorEmbed('Unknown modal interaction.')],
            ephemeral: true
          });
      }
    } catch (error) {
      logger.error('Error handling modal interaction:', error);
      
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          embeds: [createErrorEmbed('An error occurred while processing your request.')],
          ephemeral: true
        });
      }
    }
  }
};

async function handleTicketForm(interaction, ticketType, userId) {
  await interaction.deferReply({ ephemeral: true });

  try {
    // Get guild configuration
    const config = await Config.findOne({ guildId: interaction.guild.id });
    if (!config) {
      return interaction.editReply({
        embeds: [createErrorEmbed('Bot configuration not found.')]
      });
    }

    // Extract form data
    const ign = interaction.fields.getTextInputValue('ign');
    const quantity = interaction.fields.getTextInputValue('quantity');
    const notes = interaction.fields.getTextInputValue('notes') || '';

    let details;
    let validationErrors = [];

    if (ticketType === 'dungeon') {
      const floor = interaction.fields.getTextInputValue('floor');
      const tier = interaction.fields.getTextInputValue('tier');

      // Validate inputs
      const validatedFloor = validateDungeonFloor(floor);
      const validatedTier = validateDungeonTier(tier);
      const validatedQuantity = validateDungeonQuantity(quantity);

      if (!validatedFloor) validationErrors.push(`Invalid floor: ${floor}. Use F1-F7 or M1-M7.`);
      if (!validatedTier) validationErrors.push(`Invalid tier: ${tier}. Use S or S+.`);
      if (validatedQuantity === 0) validationErrors.push(`Invalid quantity: ${quantity}. Use 1-10.`);

      if (validationErrors.length > 0) {
        return interaction.editReply({
          embeds: [createErrorEmbed(`Validation errors:\n${validationErrors.join('\n')}`)]
        });
      }

      details = {
        ign,
        floor: validatedFloor,
        tier: validatedTier,
        quantity: validatedQuantity,
        notes,
        floorOrSlayer: validatedFloor
      };

    } else if (ticketType === 'slayer') {
      const slayer = interaction.fields.getTextInputValue('slayer');
      const tier = interaction.fields.getTextInputValue('tier');

      // Validate inputs
      const validatedSlayer = validateSlayerName(slayer);
      const validatedTier = validateSlayerTier(tier);
      const validatedQuantity = validateSlayerQuantity(quantity);

      if (!validatedSlayer) validationErrors.push(`Invalid slayer: ${slayer}. Use: Revenant Horror, Tarantula Broodfather, Sven Packmaster, Voidgloom Seraph, Inferno Demonlord, or Riftstalker Bloodfiend.`);
      if (!validatedTier) validationErrors.push(`Invalid tier: ${tier}. Use T1-T5.`);
      if (validatedQuantity === 0) validationErrors.push(`Invalid quantity: ${quantity}. Use 1-20.`);

      if (validationErrors.length > 0) {
        return interaction.editReply({
          embeds: [createErrorEmbed(`Validation errors:\n${validationErrors.join('\n')}`)]
        });
      }

      details = {
        ign,
        slayerName: validatedSlayer,
        tier: validatedTier,
        quantity: validatedQuantity,
        notes,
        floorOrSlayer: `${validatedSlayer} ${validatedTier}`
      };
    }

    // Create ticket channel
    const channel = await createTicketChannel(
      interaction.guild,
      config,
      ticketType,
      interaction.user.id,
      null // ticketId will be generated
    );

    // Create ticket record
    const ticket = await createTicket(
      interaction.guild.id,
      channel.id,
      interaction.user.id,
      ticketType,
      details
    );

    // Post ticket embed in the channel
    const ticketEmbed = createTicketEmbed(ticket);
    await channel.send(ticketEmbed);

    // Welcome message
    await channel.send(`Welcome <@${interaction.user.id}>! Your ${ticketType} carry ticket has been created. A carrier will claim this ticket soon.`);

    // Respond to the user
    await interaction.editReply({
      embeds: [createSuccessEmbed(`✅ ${ticketType.charAt(0).toUpperCase() + ticketType.slice(1)} ticket created in ${channel}!`)]
    });

    logger.info(`Ticket ${ticket.ticketId} created by user ${interaction.user.id} in channel ${channel.id}`);

  } catch (error) {
    logger.error('Error creating ticket:', error);
    await interaction.editReply({
      embeds: [createErrorEmbed('Failed to create ticket. Please try again or contact an administrator.')]
    });
  }
}

async function handleCarryCompletion(interaction, ticketId) {
  await interaction.deferReply({ ephemeral: true });

  try {
    const { createApprovalRequest, sendApprovalRequest } = require('../services/approvalService');
    const { updateTicketStatus } = require('../services/ticketService');
    const { validateProofUrls } = require('../utils/validators');

    // Get guild configuration
    const config = await Config.findOne({ guildId: interaction.guild.id });
    if (!config) {
      return interaction.editReply({
        embeds: [createErrorEmbed('Bot configuration not found.')]
      });
    }

    // Get the ticket
    const Ticket = require('../models/Ticket');
    const ticket = await Ticket.findOne({ ticketId });
    if (!ticket) {
      return interaction.editReply({
        embeds: [createErrorEmbed('Ticket not found.')]
      });
    }

    // Extract modal data
    const completedQuantity = parseInt(interaction.fields.getTextInputValue('completed_quantity'));
    const summary = interaction.fields.getTextInputValue('summary');
    const proofUrlsInput = interaction.fields.getTextInputValue('proof_urls') || '';

    // Validate completed quantity
    let validatedQuantity = completedQuantity;
    if (ticket.type === 'dungeon') {
      validatedQuantity = Math.min(Math.max(completedQuantity || 1, 0), 10);
    } else if (ticket.type === 'slayer') {
      validatedQuantity = Math.min(Math.max(completedQuantity || 1, 0), 20);
    }

    if (validatedQuantity !== completedQuantity) {
      logger.warn(`Quantity adjusted from ${completedQuantity} to ${validatedQuantity} for ticket ${ticketId}`);
    }

    // Validate proof URLs
    const proofUrls = validateProofUrls(proofUrlsInput);

    // Create completion details
    const completionDetails = {
      ...ticket.details,
      type: ticket.type,
      completedQuantity: validatedQuantity,
      summary: summary.trim()
    };

    // Create approval request
    const approvalRequest = await createApprovalRequest(
      interaction.guild.id,
      ticketId,
      interaction.user.id,
      ticket.requesterId,
      completionDetails,
      proofUrls
    );

    // Update ticket status
    await updateTicketStatus(ticketId, 'pending_approval');

    // Send approval request to managers
    await sendApprovalRequest(interaction.guild, config, approvalRequest);

    // Update ticket embed in channel to show pending status
    const channel = interaction.guild.channels.cache.get(ticket.channelId);
    if (channel) {
      const updatedTicket = { ...ticket.toObject(), status: 'pending_approval' };
      const updatedEmbed = createTicketEmbed(updatedTicket, ticket.claimerId);
      
      // Find and update the ticket message
      const messages = await channel.messages.fetch({ limit: 10 });
      const ticketMessage = messages.find(msg => 
        msg.author.bot && 
        msg.embeds[0]?.title?.includes('Carry Ticket')
      );
      
      if (ticketMessage) {
        await ticketMessage.edit(updatedEmbed);
      }

      // Send completion notification
      await channel.send(`📋 <@${interaction.user.id}> submitted completion for approval! Managers will review it soon.`);
    }

    // Respond to the user
    await interaction.editReply({
      embeds: [createSuccessEmbed(
        `✅ Carry completion submitted for approval!\n\n` +
        `**Points to award:** ${approvalRequest.pointsToAward}\n` +
        `**Summary:** ${summary}\n` +
        `**Proof URLs:** ${proofUrls.length || 'None provided'}\n\n` +
        `Managers will review your submission shortly.`
      )]
    });

    logger.info(`Carry completion submitted for ticket ${ticketId} by user ${interaction.user.id}`);

  } catch (error) {
    logger.error('Error processing carry completion:', error);
    await interaction.editReply({
      embeds: [createErrorEmbed('Failed to process carry completion. Please try again or contact an administrator.')]
    });
  }
}

async function handleApprovalReason(interaction, action, requestId) {
  await interaction.deferReply({ ephemeral: true });

  try {
    const { 
      getApprovalRequestById, 
      updateApprovalRequestStatus, 
      rollbackApprovalRequest,
      validateManagerPermissions,
      awardPointsAtomic 
    } = require('../services/approvalService');
    const { updateTicketStatus } = require('../services/ticketService');

    // Get guild configuration
    const config = await Config.findOne({ guildId: interaction.guild.id });
    if (!config) {
      return interaction.editReply({
        embeds: [createErrorEmbed('Bot configuration not found.')]
      });
    }

    // Get the approval request
    const request = await getApprovalRequestById(requestId);
    if (!request) {
      return interaction.editReply({
        embeds: [createErrorEmbed('Approval request not found.')]
      });
    }

    // Validate manager permissions (role check and self-approval prevention)
    try {
      await validateManagerPermissions(interaction.guild, interaction.user.id, config, request);
    } catch (validationError) {
      return interaction.editReply({
        embeds: [createErrorEmbed(validationError.message)]
      });
    }

    const reason = interaction.fields.getTextInputValue('reason') || 'No reason provided';
    
    if (action === 'approve') {
      // Handle approval
      const pointsOverrideInput = interaction.fields.getTextInputValue('points_override');
      let pointsToAward = request.pointsToAward;
      
      if (pointsOverrideInput?.trim()) {
        const override = parseInt(pointsOverrideInput);
        if (!isNaN(override) && override >= 0) {
          pointsToAward = override;
        }
      }

      // ATOMIC OPERATION: Only update if request is still pending
      const updatedRequest = await updateApprovalRequestStatus(requestId, 'approved', interaction.user.id, reason);
      
      if (!updatedRequest) {
        // Request was already processed by another manager
        return interaction.editReply({
          embeds: [createErrorEmbed('This request has already been processed by another manager.')]
        });
      }

      // Award points atomically (only if the status update succeeded)
      let pointsAwarded = false;
      try {
        await awardPointsAtomic(
          interaction.guild.id, 
          request.claimerId, 
          pointsToAward, 
          request.details.type
        );
        pointsAwarded = true;
      } catch (pointsError) {
        logger.error(`Failed to award points for request ${requestId}:`, pointsError);
        
        // Rollback the approval status using the proper rollback function
        try {
          const rollbackResult = await rollbackApprovalRequest(
            requestId, 
            `Points award failed - reverted to pending. Error: ${pointsError.message}`
          );
          
          if (rollbackResult) {
            logger.info(`Successfully rolled back request ${requestId} due to points award failure`);
            
            return interaction.editReply({
              embeds: [createErrorEmbed('Failed to award points. The approval has been cancelled and reverted to pending status.')]
            });
          } else {
            // Critical error: rollback also failed - request is now in inconsistent state
            logger.error(`CRITICAL: Failed to rollback request ${requestId} after points award failure - request in inconsistent state!`);
            
            return interaction.editReply({
              embeds: [createErrorEmbed(
                '⚠️ **CRITICAL ERROR**: Failed to award points AND failed to rollback the approval. ' +
                'This request is now in an inconsistent state. Please contact an administrator immediately. ' +
                `Request ID: ${requestId}`
              )]
            });
          }
        } catch (rollbackError) {
          // Critical error: rollback threw an exception
          logger.error(`CRITICAL: Exception during rollback of request ${requestId}:`, rollbackError);
          
          return interaction.editReply({
            embeds: [createErrorEmbed(
              '⚠️ **CRITICAL ERROR**: Failed to award points AND encountered exception during rollback. ' +
              'This request may be in an inconsistent state. Please contact an administrator immediately. ' +
              `Request ID: ${requestId}`
            )]
          });
        }
      }

      // Update ticket status (only if points were successfully awarded)
      if (pointsAwarded) {
        await updateTicketStatus(request.ticketId, 'approved');

        // Send approval notification to approved channel
        const approvedChannel = await interaction.guild.channels.fetch(config.approvedChannelId);
        if (approvedChannel) {
          const approvalEmbed = createSuccessEmbed(
            `**✅ Carry Request Approved**\n\n` +
            `**Ticket:** ${request.ticketId}\n` +
            `**Carrier:** <@${request.claimerId}>\n` +
            `**Requester:** <@${request.requesterId}>\n` +
            `**Manager:** <@${interaction.user.id}>\n` +
            `**Points Awarded:** ${pointsToAward}\n` +
            `**Reason:** ${reason}\n` +
            `**Proof:** ${request.proofUrls?.join('\n') || 'None provided'}`
          );
          
          await approvedChannel.send({ embeds: [approvalEmbed] });
        }

        // Update ticket channel
        const ticket = await require('../models/Ticket').findOne({ ticketId: request.ticketId });
        if (ticket) {
          const channel = interaction.guild.channels.cache.get(ticket.channelId);
          if (channel) {
            await channel.send(`✅ **Carry Approved!** <@${request.claimerId}> has been awarded ${pointsToAward} points! Thanks for the carry! 🎉`);
          }
        }

        await interaction.editReply({
          embeds: [createSuccessEmbed(`Request approved! ${pointsToAward} points awarded to <@${request.claimerId}>.`)]
        });

        logger.info(`Request ${requestId} approved by ${interaction.user.id}, ${pointsToAward} points awarded to ${request.claimerId}`);
      }

    } else if (action === 'decline') {
      // Handle decline with atomic operation
      const updatedRequest = await updateApprovalRequestStatus(requestId, 'declined', interaction.user.id, reason);
      
      if (!updatedRequest) {
        // Request was already processed by another manager
        return interaction.editReply({
          embeds: [createErrorEmbed('This request has already been processed by another manager.')]
        });
      }

      await updateTicketStatus(request.ticketId, 'declined');

      // Send decline notification to declined channel
      const declinedChannel = await interaction.guild.channels.fetch(config.declinedChannelId);
      if (declinedChannel) {
        const declineEmbed = createErrorEmbed(
          `**❌ Carry Request Declined**\n\n` +
          `**Ticket:** ${request.ticketId}\n` +
          `**Carrier:** <@${request.claimerId}>\n` +
          `**Requester:** <@${request.requesterId}>\n` +
          `**Manager:** <@${interaction.user.id}>\n` +
          `**Reason:** ${reason}\n` +
          `**Proof:** ${request.proofUrls?.join('\n') || 'None provided'}`
        );
        
        await declinedChannel.send({ embeds: [declineEmbed] });
      }

      // Update ticket channel
      const ticket = await require('../models/Ticket').findOne({ ticketId: request.ticketId });
      if (ticket) {
        const channel = interaction.guild.channels.cache.get(ticket.channelId);
        if (channel) {
          await channel.send(`❌ **Carry Declined** by <@${interaction.user.id}>: ${reason}`);
        }
      }

      await interaction.editReply({
        embeds: [createErrorEmbed(`Request declined. Reason: ${reason}`)]
      });

      logger.info(`Request ${requestId} declined by ${interaction.user.id}: ${reason}`);
    }

  } catch (error) {
    logger.error('Error processing approval decision:', error);
    await interaction.editReply({
      embeds: [createErrorEmbed('Failed to process approval decision. Please try again or contact an administrator.')]
    });
  }
}
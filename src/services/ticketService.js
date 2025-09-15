const { PermissionFlagsBits, ChannelType } = require('discord.js');
const Ticket = require('../models/Ticket');
const Config = require('../models/Config');
const { generateShortId } = require('../utils/validators');
const logger = require('../utils/logger');

/**
 * Create a ticket channel with proper permissions
 */
async function createTicketChannel(guild, config, ticketType, requesterId, ticketId) {
  try {
    // Determine the category
    const categoryId = ticketType === 'dungeon' ? config.dungeonCategoryId : config.slayerCategoryId;
    const category = await guild.channels.fetch(categoryId);
    
    if (!category || category.type !== ChannelType.GuildCategory) {
      throw new Error(`Invalid category for ${ticketType} tickets`);
    }

    // Create channel name
    const channelName = `carry-${ticketType}-${generateShortId()}`;

    // Create the channel
    const channel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: category.id,
      permissionOverwrites: [
        {
          id: guild.roles.everyone.id,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: requesterId,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
        },
        {
          id: config.carrierRoleId,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
        },
        {
          id: config.managerRoleId,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
        },
        {
          id: guild.client.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.EmbedLinks]
        }
      ]
    });

    logger.info(`Created ticket channel ${channel.name} for user ${requesterId}`);
    return channel;

  } catch (error) {
    logger.error('Error creating ticket channel:', error);
    throw error;
  }
}

/**
 * Check if user has an active ticket of the same type
 */
async function hasActiveTicket(guildId, userId, ticketType) {
  const activeTicket = await Ticket.findOne({
    guildId,
    requesterId: userId,
    type: ticketType,
    status: { $in: ['open', 'claimed', 'pending_approval'] }
  });

  return !!activeTicket;
}

/**
 * Create a new ticket
 */
async function createTicket(guildId, channelId, requesterId, ticketType, details) {
  const ticketId = generateShortId();
  
  const ticket = new Ticket({
    ticketId,
    guildId,
    channelId,
    requesterId,
    type: ticketType,
    details,
    status: 'open'
  });

  await ticket.save();
  logger.info(`Created ticket ${ticketId} for user ${requesterId}`);
  
  return ticket;
}

/**
 * Get ticket by ID
 */
async function getTicketById(ticketId) {
  return await Ticket.findOne({ ticketId });
}

/**
 * Update ticket status
 */
async function updateTicketStatus(ticketId, status, additionalData = {}) {
  const updateData = { status, updatedAt: new Date(), ...additionalData };
  return await Ticket.findOneAndUpdate({ ticketId }, updateData, { new: true });
}

/**
 * Atomic claim ticket
 */
async function claimTicket(ticketId, userId) {
  const updated = await Ticket.findOneAndUpdate(
    { ticketId: ticketId, claimerId: null, status: 'open' },
    { claimerId: userId, status: 'claimed', updatedAt: new Date() },
    { new: true }
  );
  
  if (updated) {
    logger.info(`Ticket ${ticketId} claimed by user ${userId}`);
  }
  
  return updated;
}

/**
 * Atomic close ticket - prevents duplicate closures
 */
async function closeTicketAtomic(ticketId, closerId) {
  const updated = await Ticket.findOneAndUpdate(
    { ticketId: ticketId, status: { $ne: 'closed' } }, // Only close if not already closed
    { status: 'closed', closerId: closerId, closedAt: new Date(), updatedAt: new Date() },
    { new: true }
  );
  
  if (updated) {
    logger.info(`Ticket ${ticketId} closed by user ${closerId}`);
  }
  
  return updated;
}

module.exports = {
  createTicketChannel,
  hasActiveTicket,
  createTicket,
  getTicketById,
  updateTicketStatus,
  claimTicket,
  closeTicketAtomic
};
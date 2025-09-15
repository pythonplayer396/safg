const Request = require('../models/Request');
const Config = require('../models/Config');
const { generateShortId } = require('../utils/validators');
const { calcTotalPoints } = require('./pointsService');
const logger = require('../utils/logger');

/**
 * Create an approval request
 */
async function createApprovalRequest(guildId, ticketId, claimerId, requesterId, details, proofUrls = []) {
  try {
    const requestId = generateShortId();
    
    // Calculate points to award
    let pointsToAward = 0;
    if (details.type === 'dungeon') {
      pointsToAward = calcTotalPoints({
        type: 'dungeon',
        floor: details.floor,
        tier: details.tier
      }, details.completedQuantity || details.quantity);
    } else if (details.type === 'slayer') {
      pointsToAward = calcTotalPoints({
        type: 'slayer',
        slayerName: details.slayerName,
        tier: details.tier
      }, details.completedQuantity || details.quantity);
    }

    const request = new Request({
      requestId,
      guildId,
      ticketId,
      claimerId,
      requesterId,
      details: {
        ...details,
        summary: details.summary || `${details.floorOrSlayer} x${details.completedQuantity || details.quantity}`
      },
      pointsToAward,
      proofUrls,
      status: 'pending'
    });

    await request.save();
    logger.info(`Created approval request ${requestId} for ticket ${ticketId}`);
    
    return request;
  } catch (error) {
    logger.error('Error creating approval request:', error);
    throw error;
  }
}

/**
 * Get approval request by ID
 */
async function getApprovalRequestById(requestId) {
  return await Request.findOne({ requestId });
}

/**
 * Atomically update approval request status only if it's still pending
 * Returns null if the request was already processed (prevents double-processing)
 */
async function updateApprovalRequestStatus(requestId, status, managerId, reason) {
  const updateData = {
    status,
    managerId,
    managerReason: reason,
    updatedAt: new Date()
  };

  // Atomic operation: only update if status is still 'pending'
  // This prevents race conditions where multiple managers try to approve/decline simultaneously
  const result = await Request.findOneAndUpdate(
    { requestId, status: 'pending' }, // Only update if still pending
    updateData, 
    { new: true }
  );

  if (!result) {
    logger.warn(`Attempted to update already processed request ${requestId} to ${status}`);
  }

  return result;
}

/**
 * Send approval request to managers channel
 */
async function sendApprovalRequest(guild, config, request) {
  try {
    const approvalChannel = await guild.channels.fetch(config.approvalRequestChannelId);
    if (!approvalChannel) {
      throw new Error('Approval request channel not found');
    }

    const { createApprovalEmbed } = require('../utils/embeds');
    const approvalEmbed = createApprovalEmbed(request);
    
    const message = await approvalChannel.send(approvalEmbed);
    logger.info(`Posted approval request ${request.requestId} to channel ${approvalChannel.id}`);
    
    return message;
  } catch (error) {
    logger.error('Error sending approval request:', error);
    throw error;
  }
}

/**
 * Validate that a user has manager role and can approve the request
 */
async function validateManagerPermissions(guild, userId, config, request) {
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) {
    throw new Error('Manager not found in guild');
  }

  // Check manager role
  if (!member.roles.cache.has(config.managerRoleId)) {
    throw new Error('You need the Manager role to approve/decline requests.');
  }

  // Prevent self-approval
  if (request.claimerId === userId) {
    throw new Error('You cannot approve your own carry request.');
  }

  return true;
}

/**
 * Rollback an approval request from any status back to pending
 * This is used when operations fail after status was already updated
 */
async function rollbackApprovalRequest(requestId, rollbackReason) {
  const updateData = {
    status: 'pending',
    managerId: null,
    managerReason: rollbackReason,
    updatedAt: new Date()
  };

  // Unlike updateApprovalRequestStatus, this can revert ANY status back to pending
  const result = await Request.findOneAndUpdate(
    { requestId }, // No status filter - can rollback from any status
    updateData, 
    { new: true }
  );

  if (result) {
    logger.info(`Rolled back request ${requestId} to pending: ${rollbackReason}`);
  } else {
    logger.error(`Failed to rollback request ${requestId} - request not found`);
  }

  return result;
}

/**
 * Atomically award points only if the request was successfully updated to approved status
 */
async function awardPointsAtomic(guildId, carrierId, pointsToAward, carryType) {
  const Points = require('../models/Points');
  
  const pointsField = carryType === 'dungeon' ? 'pointsDungeon' : 'pointsSlayer';
  const updateDoc = {
    $inc: {
      [pointsField]: pointsToAward,
      pointsTotal: pointsToAward,
      approvedCount: 1
    },
    $set: { lastUpdated: new Date() }
  };

  const result = await Points.findOneAndUpdate(
    { guildId, userId: carrierId },
    updateDoc,
    { upsert: true, new: true }
  );

  logger.info(`Awarded ${pointsToAward} points to ${carrierId} for ${carryType} carry`);
  return result;
}

module.exports = {
  createApprovalRequest,
  getApprovalRequestById,
  updateApprovalRequestStatus,
  rollbackApprovalRequest,
  validateManagerPermissions,
  awardPointsAtomic,
  sendApprovalRequest
};
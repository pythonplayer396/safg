const mongoose = require('mongoose');
const { Schema } = mongoose;

const TicketSchema = new Schema({
  ticketId: { type: String, required: true, unique: true },
  guildId: { type: String, required: true },
  channelId: { type: String, required: true },
  requesterId: { type: String, required: true },
  claimerId: { type: String, default: null },
  type: { type: String, enum: ['dungeon','slayer'], required: true },
  details: Object, // { ign, floor/slayer, tier, quantity, notes }
  status: { 
    type: String, 
    enum: ['open','claimed','pending_approval','approved','declined','closed'], 
    default: 'open' 
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

TicketSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Ticket', TicketSchema);
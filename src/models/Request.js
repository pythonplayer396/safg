const mongoose = require('mongoose');
const { Schema } = mongoose;

const RequestSchema = new Schema({
  requestId: { type: String, required: true, unique: true },
  guildId: { type: String, required: true },
  ticketId: { type: String, required: true },
  claimerId: { type: String, required: true },
  requesterId: { type: String, required: true },
  details: Object, // repeated snapshot
  pointsToAward: { type: Number, required: true },
  proofUrls: [String],
  status: { type: String, enum: ['pending','approved','declined'], default: 'pending' },
  managerId: String,
  managerReason: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

RequestSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Request', RequestSchema);
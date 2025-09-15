const mongoose = require('mongoose');
const { Schema } = mongoose;

const PointsSchema = new Schema({
  guildId: { type: String, required: true },
  userId: { type: String, required: true },
  pointsDungeon: { type: Number, default: 0 },
  pointsSlayer: { type: Number, default: 0 },
  pointsTotal: { type: Number, default: 0 },
  approvedCount: { type: Number, default: 0 },
  lastUpdated: { type: Date, default: Date.now }
});

// Compound index for efficient queries
PointsSchema.index({ guildId: 1, userId: 1 }, { unique: true });

PointsSchema.pre('save', function(next) {
  this.lastUpdated = new Date();
  this.pointsTotal = this.pointsDungeon + this.pointsSlayer;
  next();
});

module.exports = mongoose.model('Points', PointsSchema);
const mongoose = require('mongoose');

const StateSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    type: {
      type: String,
      enum: ['state', 'union_territory'],
      default: 'state',
    },
    districts: [
      {
        type: String,
        trim: true,
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'states',
  }
);

StateSchema.index({ name: 1 });
StateSchema.index({ code: 1 });

module.exports = mongoose.model('State', StateSchema);

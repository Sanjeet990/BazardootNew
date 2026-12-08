const mongoose = require('mongoose');

const CategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    parents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
        default: [],
      },
    ],
    coverImage: {
      type: String,
      default: '',
    },
    icon: {
      type: String,
      default: 'Package',
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Category', CategorySchema);

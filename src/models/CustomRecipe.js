import mongoose from 'mongoose';

const ingredientSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  protein_g: {
    type: Number,
    default: 0
  },
  carbs_g: {
    type: Number,
    default: 0
  },
  fat_g: {
    type: Number,
    default: 0
  }
}, { _id: false });

const customRecipeSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  recipeName: {
    type: String,
    required: [true, 'Recipe name is required'],
    trim: true
  },
  servingSize: {
    type: String,
    default: '1 serving',
    trim: true
  },
  calories_kcal: {
    type: Number,
    required: [true, 'Calories are required'],
    min: [0, 'Calories cannot be negative']
  },
  protein_g: {
    type: Number,
    default: 0,
    min: [0, 'Protein cannot be negative']
  },
  carbs_g: {
    type: Number,
    default: 0,
    min: [0, 'Carbs cannot be negative']
  },
  fat_g: {
    type: Number,
    default: 0,
    min: [0, 'Fat cannot be negative']
  },
  ingredients: [ingredientSchema],
  useCollectiveValues: {
    type: Boolean,
    default: true
  },
  // For search and categorization
  isCustomRecipe: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for faster queries
customRecipeSchema.index({ userId: 1, recipeName: 1 });
customRecipeSchema.index({ userId: 1, createdAt: -1 });

// Update the updatedAt timestamp before saving
customRecipeSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

const CustomRecipe = mongoose.model('CustomRecipe', customRecipeSchema);

export default CustomRecipe;

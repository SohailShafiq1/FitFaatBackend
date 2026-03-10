import CustomRecipe from '../models/CustomRecipe.js';

// Create a new custom recipe
export const createCustomRecipe = async (req, res) => {
  try {
    const { 
      recipeName, 
      servingSize, 
      calories_kcal, 
      protein_g, 
      carbs_g, 
      fat_g, 
      ingredients, 
      useCollectiveValues 
    } = req.body;

    const userId = req.user?._id || req.body.userId;

    console.log('[createCustomRecipe] Request:', { userId, recipeName, calories_kcal });

    // Validate required fields
    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    if (!recipeName || !calories_kcal) {
      return res.status(400).json({
        success: false,
        message: 'Recipe name and calories are required'
      });
    }

    // Create new custom recipe
    const customRecipe = new CustomRecipe({
      userId,
      recipeName: recipeName.trim(),
      servingSize: servingSize || '1 serving',
      calories_kcal: parseFloat(calories_kcal),
      protein_g: parseFloat(protein_g) || 0,
      carbs_g: parseFloat(carbs_g) || 0,
      fat_g: parseFloat(fat_g) || 0,
      ingredients: ingredients || [],
      useCollectiveValues: useCollectiveValues !== undefined ? useCollectiveValues : true,
      isCustomRecipe: true
    });

    const savedRecipe = await customRecipe.save();

    console.log('[createCustomRecipe] Recipe created:', savedRecipe._id);

    res.status(201).json({
      success: true,
      message: 'Custom recipe created successfully',
      data: savedRecipe
    });
  } catch (error) {
    console.error('[createCustomRecipe] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating custom recipe',
      error: error.message
    });
  }
};

// Get all custom recipes for a user
export const getUserCustomRecipes = async (req, res) => {
  try {
    const userId = req.user?._id || req.params.userId || req.query.userId;

    console.log('[getUserCustomRecipes] Fetching recipes for user:', userId);

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    const recipes = await CustomRecipe.find({ userId })
      .sort({ createdAt: -1 })
      .lean();

    console.log('[getUserCustomRecipes] Found recipes:', recipes.length);

    res.status(200).json({
      success: true,
      data: recipes,
      count: recipes.length
    });
  } catch (error) {
    console.error('[getUserCustomRecipes] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching custom recipes',
      error: error.message
    });
  }
};

// Get a single custom recipe by ID
export const getCustomRecipeById = async (req, res) => {
  try {
    const { recipeId } = req.params;
    const userId = req.user?._id;

    console.log('[getCustomRecipeById] Fetching recipe:', recipeId);

    const recipe = await CustomRecipe.findOne({ 
      _id: recipeId,
      userId: userId 
    });

    if (!recipe) {
      return res.status(404).json({
        success: false,
        message: 'Recipe not found'
      });
    }

    res.status(200).json({
      success: true,
      data: recipe
    });
  } catch (error) {
    console.error('[getCustomRecipeById] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching recipe',
      error: error.message
    });
  }
};

// Update a custom recipe
export const updateCustomRecipe = async (req, res) => {
  try {
    const { recipeId } = req.params;
    const userId = req.user?._id;
    const updates = req.body;

    console.log('[updateCustomRecipe] Updating recipe:', recipeId);

    const recipe = await CustomRecipe.findOneAndUpdate(
      { _id: recipeId, userId: userId },
      { ...updates, updatedAt: Date.now() },
      { new: true, runValidators: true }
    );

    if (!recipe) {
      return res.status(404).json({
        success: false,
        message: 'Recipe not found or unauthorized'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Recipe updated successfully',
      data: recipe
    });
  } catch (error) {
    console.error('[updateCustomRecipe] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating recipe',
      error: error.message
    });
  }
};

// Delete a custom recipe
export const deleteCustomRecipe = async (req, res) => {
  try {
    const { recipeId } = req.params;
    const userId = req.user?._id;

    console.log('[deleteCustomRecipe] Deleting recipe:', recipeId);

    const recipe = await CustomRecipe.findOneAndDelete({
      _id: recipeId,
      userId: userId
    });

    if (!recipe) {
      return res.status(404).json({
        success: false,
        message: 'Recipe not found or unauthorized'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Recipe deleted successfully'
    });
  } catch (error) {
    console.error('[deleteCustomRecipe] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting recipe',
      error: error.message
    });
  }
};

// Search custom recipes for a user
export const searchCustomRecipes = async (req, res) => {
  try {
    const userId = req.user?._id || req.query.userId;
    const { query } = req.query;

    console.log('[searchCustomRecipes] Searching recipes:', { userId, query });

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    let searchQuery = { userId };

    if (query && query.trim()) {
      searchQuery.recipeName = { 
        $regex: query.trim(), 
        $options: 'i' 
      };
    }

    const recipes = await CustomRecipe.find(searchQuery)
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: recipes,
      count: recipes.length
    });
  } catch (error) {
    console.error('[searchCustomRecipes] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching recipes',
      error: error.message
    });
  }
};

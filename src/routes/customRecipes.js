import express from 'express';
import {
  createCustomRecipe,
  getUserCustomRecipes,
  getCustomRecipeById,
  updateCustomRecipe,
  deleteCustomRecipe,
  searchCustomRecipes
} from '../controllers/customRecipeController.js';

const router = express.Router();

// Create a new custom recipe
router.post('/', createCustomRecipe);

// Search user's custom recipes
router.get('/search', searchCustomRecipes);

// Get all custom recipes for a user
router.get('/user/:userId', getUserCustomRecipes);

// Get a single custom recipe by ID
router.get('/:recipeId', getCustomRecipeById);

// Update a custom recipe
router.put('/:recipeId', updateCustomRecipe);

// Delete a custom recipe
router.delete('/:recipeId', deleteCustomRecipe);

export default router;

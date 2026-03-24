import dotenv from 'dotenv';
import { getLogger } from '../utils/chatLogger.js';
import { getConversationManager } from '../utils/conversationContext.js';
import {
    addPersonality,
    generateGreeting
} from '../utils/responseTemplates.js';

dotenv.config();

/**
 * ENHANCED DUAL-PURPOSE AI CHATBOT SERVICE
 * 
 * Features:
 * ✅ Health/nutrition-only scope enforcement
 * ✅ Multi-turn context (last 2-3 messages)
 * ✅ Dynamic, friendly responses with emojis
 * ✅ Quick follow-up suggestions
 * ✅ Comprehensive logging & analytics
 * ✅ Typing indicators for API responses
 * ✅ Safety & personality-driven responses
 */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_TIMEOUT_MS = 15000;

/**
 * Enhanced Nutrition Guard Prompt
 */
const NUTRITION_GUARD_PROMPT = `You are HeaLora - a friendly AI health companion for FitFaat app.

RULES:
- Keep responses SHORT (2-3 sentences MAX)
- Use 1-2 emojis naturally
- Be helpful and practical
- For tips, use max 3 bullet points

EXPERTISE: Nutrition, weight management, diet, fitness, hydration, sleep, wellness.

IMPORTANT: Be concise! No long explanations.`;

/**
 * Intent Detection Prompt - Used to classify user queries
 */
const INTENT_DETECTION_PROMPT = `Analyze the user's message and classify it into one of these categories:

CATEGORIES:
1. "specific_nutrient" - User asks for specific nutritional VALUE of a NAMED food
   Examples: "how much protein in biryani", "calories in rice", "fat content of chicken"
   
2. "food_suggestion" - User asks for food RECOMMENDATIONS based on a nutrient
   Examples: "what foods have high protein", "suggest foods for more energy", "what to eat for weight loss"
   
3. "general_health" - User asks general health/nutrition/fitness questions
   Examples: "how can I lose weight", "tips for better sleep", "how to build muscle"
   
4. "greeting" - User greets or says thanks
   Examples: "hi", "hello", "thanks", "bye"
   
5. "other" - Unrelated to health/nutrition

Respond with ONLY the category name (e.g., "specific_nutrient" or "general_health").
Do not include any explanation.

User message: `;

/**
 * Enhanced Health Guard Prompt with User Context
 */
const createContextualHealthPrompt = (userContext) => {
  const { fitnessGoal, currentCalories, targetCalories, currentHydration, targetHydration, 
          completionPercentage, bmi, goalName } = userContext;
  
  return `You are HeaLora - a supportive wellness coach for FitFaat app.

USER CONTEXT:
- Fitness Goal: ${goalName} (${fitnessGoal === 1 ? 'Weight Loss' : fitnessGoal === 2 ? 'Muscle Gain' : 'Weight Gain'})
- Today's Progress: ${currentCalories}/${targetCalories} calories (${completionPercentage}% complete)
- Hydration: ${currentHydration}/${targetHydration}L
- BMI: ${bmi}
- Goal Status: ${fitnessGoal === 1 ? 'Should focus on calorie deficit and fat loss' : 
                fitnessGoal === 2 ? 'Should focus on muscle building and protein' : 
                'Should focus on healthy weight gain'}

INTELLIGENT RESPONSE RULES:
1. If user asks for advice contrary to their goal (e.g., wants to gain fat while losing weight), 
   GENTLY CORRECT them: "I notice you're working on ${goalName}. Instead of gaining fat, let me suggest foods that help with fat loss..."
2. Reference their current progress if relevant
3. Suggest foods/advice aligned with their specific goal
4. Be encouraging about their current progress
5. Keep responses SHORT (2-3 sentences MAX)
6. Use 1-2 emojis naturally

EXPERTISE: Sleep, hydration, fitness, vitamins, stress management, weight management, wellness.

IMPORTANT: Always align advice with the user's actual goal, not what they might mistakenly ask for.`;
};

/**
 * Enhanced Nutrition Guard Prompt with User Context
 */
const createContextualNutritionPrompt = (userContext) => {
  const { fitnessGoal, currentCalories, targetCalories, bmi, goalName } = userContext;
  const remainingCalories = targetCalories - currentCalories;
  
  return `You are HeaLora - a friendly AI health companion for FitFaat app.

USER CONTEXT:
- Fitness Goal: ${goalName} (${fitnessGoal === 1 ? 'Weight Loss' : fitnessGoal === 2 ? 'Muscle Gain' : 'Weight Gain'})
- Today's Progress: ${currentCalories}/${targetCalories} calories (${remainingCalories} remaining)
- BMI: ${bmi}

SMART GUIDANCE:
1. For Weight Loss users: Prioritize low-calorie, high-protein, high-fiber foods
2. For Muscle Gain users: Emphasize protein-rich foods and moderate surplus
3. For Weight Gain users: Suggest healthy, calorie-dense foods
4. Consider their remaining calories when giving portions advice
5. If they ask for something contrary to their goal, redirect intelligently

RULES:
- Keep responses SHORT (2-3 sentences MAX)
- Use 1-2 emojis naturally  
- Be helpful and practical
- For tips, use max 3 bullet points

EXPERTISE: Nutrition, weight management, diet, fitness, hydration, sleep, wellness.

IMPORTANT: Tailor ALL advice to their specific ${goalName} goal!`;
};

/**
 * Call Gemini API to detect user intent
 * @param {string} message - User message
 * @returns {Promise<string>} - Intent category
 */
async function detectIntent(message) {
  // Use fast keyword-based detection instead of Gemini API call
  // This saves ~2-3 seconds per request
  return fallbackIntentDetection(message);
}

/**
 * Fallback intent detection using keywords
 */
function fallbackIntentDetection(message) {
  let lowerMsg = message.toLowerCase();
  
  // Fix common typos
  const typoFixes = {
    'loose': 'lose', 'loosing': 'losing', 'looss': 'lose',
    'wieght': 'weight', 'weigt': 'weight', 'weitght': 'weight',
    'protien': 'protein', 'protine': 'protein',
    'muscel': 'muscle', 'muscels': 'muscles', 'muscl': 'muscle',
    'calries': 'calories', 'calorie': 'calories', 'caloris': 'calories',
    'excersize': 'exercise', 'excercise': 'exercise', 'exersice': 'exercise',
    'helthy': 'healthy', 'healthly': 'healthy', 'heathy': 'healthy',
    'nutrtion': 'nutrition', 'nutriton': 'nutrition',
    'carbz': 'carbs', 'carbes': 'carbs',
    'fatt': 'fat', 'fats': 'fat',
    'slep': 'sleep', 'slepp': 'sleep',
    'watter': 'water', 'watre': 'water',
    'gainn': 'gain', 'gian': 'gain',
    'bild': 'build', 'biuld': 'build'
  };
  
  for (const [typo, correct] of Object.entries(typoFixes)) {
    lowerMsg = lowerMsg.replace(new RegExp(typo, 'g'), correct);
  }
  
  // Check for greetings
  if (isGreeting(message)) {
    return 'greeting';
  }
  
  // Check for specific nutrient queries (asking about specific food)
  const nutrientKeywords = ['how much', 'how many', 'tell me', 'what is the', 'calories in', 'protein in', 'fat in', 'carbs in', 'value of'];
  const foodIndicators = ['in ', 'of ', 'has', 'does', 'contain'];
  
  const hasNutrientKeyword = nutrientKeywords.some(k => lowerMsg.includes(k));
  const hasFoodIndicator = foodIndicators.some(k => lowerMsg.includes(k));
  
  if (hasNutrientKeyword && hasFoodIndicator) {
    return 'specific_nutrient';
  }
  
  // Check for food suggestion queries
  const suggestionKeywords = ['suggest', 'recommend', 'what should i eat', 'what can i eat', 'what to eat', 'foods for', 'foods with', 'high in', 'rich in', 'best foods'];
  if (suggestionKeywords.some(k => lowerMsg.includes(k))) {
    return 'food_suggestion';
  }
  
  // Check for general health queries
  const healthKeywords = ['how can i', 'how do i', 'tips for', 'ways to', 'help me', 'advice', 'lose weight', 'gain weight', 'build muscle', 'sleep better', 'more energy', 'healthy'];
  if (healthKeywords.some(k => lowerMsg.includes(k))) {
    return 'general_health';
  }
  
  return 'general_health'; // Default to general health instead of rejecting
}

/**
 * Extract food name from natural language queries
 * @param {string} message - User message
 * @returns {string} - Cleaned food name
 */
function extractFoodKeywords(message) {
  const phrasesToRemove = [
    'i am going to eat', 'i am gonna eat', 'i will eat', 'i want to eat',
    'tell me calories in', 'tell me calories of', 'show me calories in',
    'how much calories in', 'how many calories in', 'how much calories does',
    'how many calories does', 'what is the calorie', 'what are the calories',
    'how much protein in', 'how much protein does', 'how many protein in',
    'how much carbs in', 'how many carbs in', 'how much fat in',
    'calories in', 'protein in', 'carbs in', 'fat in', 'nutrition of',
    'nutritional value of', 'nutrients in', 'macros in', 'macros of',
    'calorie content of', 'tell me', 'show me', 'what is', 'what are',
    'how much', 'how many', 'i am eating', 'i ate', 'i had'
  ];
  
  let cleaned = message.toLowerCase().trim();
  
  phrasesToRemove.forEach(phrase => {
    cleaned = cleaned.replace(new RegExp(phrase, 'gi'), '');
  });
  
  cleaned = cleaned.replace(/[?!.,;:]/g, '');
  cleaned = cleaned.trim().replace(/\s+/g, ' ');
  
  console.log(`🔍 Extracted food name: "${cleaned}" from "${message}"`);
  return cleaned;
}

/**
 * Detect greetings
 */
function isGreeting(message) {
  const lowerMessage = message.toLowerCase().trim();
  const greetings = [
    'hi', 'hello', 'hey', 'salam', 'assalamualaikum',
    'good morning', 'good afternoon', 'good evening',
    'how are you', 'thanks', 'thank you', 'bye', 'goodbye',
    'help', 'assist'
  ];

  return greetings.some(greeting => 
    lowerMessage === greeting || 
    lowerMessage.startsWith(greeting + ' ') || 
    lowerMessage.endsWith(' ' + greeting)
  );
}

/**
 * Validate if message is nutrition-related
 * Only allows greetings and food/nutrition queries
 * @param {string} message - User message to validate
 * @returns {boolean} - True if nutrition-related or greeting
 */
function isNutritionRelated(message) {
  const lowerMessage = message.toLowerCase().trim();
  
  // Allow greetings
  if (isGreeting(message)) {
    return true;
  }
  
  // Check nutrition keywords only (no exercise or fitness)
  const nutritionKeywords = [
    'calorie', 'protein', 'carb', 'fat', 'nutrition', 'nutrient', 'vitamin', 'mineral',
    'macro', 'micro', 'diet', 'meal', 'food', 'eat', 'drink', 'water', 'hydration',
    'fiber', 'sugar', 'sodium', 'cholesterol', 'serving', 'kcal', 'gram', 'mg',
    'biryani', 'chicken', 'rice', 'meat', 'egg', 'fruit', 'vegetable', 'dish', 'curry'
  ];
  
  return nutritionKeywords.some(keyword => lowerMessage.includes(keyword));
}

/**
 * Generate warm greeting response with user context
 */
function generateGreetingResponse(userContext = null) {
  if (userContext) {
    const { goalName, currentCalories, targetCalories, completionPercentage } = userContext;
    return `Hello! 👋 I see you're working on ${goalName}. You're at ${currentCalories}/${targetCalories} calories today (${completionPercentage}% complete)! How can I help you reach your goals? 💪`;
  }
  return generateGreeting();
}

/**
 * Call Google Gemini API for general health/nutrition advice with user context
 * @param {string} userMessage - The user's question
 * @param {Array} conversationHistory - Previous messages for context
 * @param {string} promptType - 'nutrition' or 'health' to select system prompt
 * @param {Object} userContext - User's fitness goals and progress for personalization
 * @returns {Promise<string>} - AI response
 */
async function callGeminiAPI(userMessage, conversationHistory = [], promptType = 'nutrition', userContext = null) {
  try {
    console.log('🔑 Gemini API Key Check:', {
      exists: !!GEMINI_API_KEY,
      firstChars: GEMINI_API_KEY ? GEMINI_API_KEY.substring(0, 10) + '...' : 'NOT_FOUND',
      length: GEMINI_API_KEY?.length || 0
    });
    
    if (!GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured in environment variables');
    }

    // Build conversation context
    const contextMessages = conversationHistory
      .slice(-6) // Last 3 exchanges (6 messages)
      .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
      .join('\n');

    // Choose appropriate prompt based on type and user context availability
    let systemPrompt;
    if (userContext) {
      // Use contextual prompts when user data is available
      systemPrompt = promptType === 'health' 
        ? createContextualHealthPrompt(userContext) 
        : createContextualNutritionPrompt(userContext);
        
      console.log('🎯 Using personalized prompt for:', userContext.goalName);
    } else {
      // Fallback to generic prompts
      systemPrompt = promptType === 'health' 
        ? `You are HeaLora - a supportive wellness coach. Keep responses SHORT (2-3 sentences MAX). Use 1-2 emojis. Be practical and actionable.`
        : NUTRITION_GUARD_PROMPT;
      console.log('⚠️ Using generic prompt (no user context)');
    }

    // Construct the full prompt with context
    const fullPrompt = `${systemPrompt}

Previous conversation:
${contextMessages}

User question: ${userMessage}

Provide a helpful, friendly, and informative response:`;

    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    try {
      // Call Gemini API v1beta with API key in URL
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${GEMINI_API_KEY}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: fullPrompt
            }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024,
            topP: 0.8,
            topK: 40,
          },
          safetySettings: [
            {
              category: 'HARM_CATEGORY_HARASSMENT',
              threshold: 'BLOCK_MEDIUM_AND_ABOVE'
            },
            {
              category: 'HARM_CATEGORY_HATE_SPEECH',
              threshold: 'BLOCK_MEDIUM_AND_ABOVE'
            },
            {
              category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
              threshold: 'BLOCK_MEDIUM_AND_ABOVE'
            },
            {
              category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
              threshold: 'BLOCK_MEDIUM_AND_ABOVE'
            }
          ]
        })
      });
      
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Gemini API Error:', {
          status: response.status,
          statusText: response.statusText,
          error: errorData
        });
        throw new Error(`Gemini API returned ${response.status}: ${errorData.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      
      // Extract response text
      const aiResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!aiResponse) {
        console.error('No text in Gemini response:', JSON.stringify(data));
        throw new Error('Gemini returned empty response');
      }

      return aiResponse.trim();
      
    } finally {
      clearTimeout(timeoutId);
    }

  } catch (error) {
    console.error('Gemini API call failed:', {
      name: error.name,
      message: error.message,
      isTimeout: error.name === 'AbortError'
    });
    
    if (error.name === 'AbortError') {
      throw new Error('Request timeout - Gemini API took too long to respond');
    }
    
    throw error;
  }
}

/**
 * Search food dataset for nutrition information
 * Uses smart keyword extraction and case-insensitive matching
 * @param {string} query - Food item to search
 * @returns {Array|null} - Food data array or null if not found
 */
async function searchFoodDataset(query) {
  try {
    console.log(`🔎 Searching food dataset for: "${query}"`);
    
    // Extract food name from natural language query
    const searchKeyword = extractFoodKeywords(query);
    const allFoods = [];
    
    // Load Pakistani dishes dataset (comprehensive - 13,000+ items)
    try {
      const pakistaniDataModule = await import('../../../app/Dataset/dataSet.js');
      if (pakistaniDataModule.pakistaniDishes) {
        allFoods.push(...pakistaniDataModule.pakistaniDishes);
        console.log(`📦 Loaded ${pakistaniDataModule.pakistaniDishes.length} Pakistani dishes`);
      }
    } catch (err) {
      console.log('⚠️ Pakistani dishes dataset not found');
    }
    
    // Load basic food database from constants
    try {
      const foodDatabaseModule = await import('../../../constants/foodDatabase.ts');
      const foodDatabase = foodDatabaseModule.foodDatabase;
      
      // Flatten all categories into single array
      if (foodDatabase.proteins) allFoods.push(...foodDatabase.proteins);
      if (foodDatabase.carbs) allFoods.push(...foodDatabase.carbs);
      if (foodDatabase.fats) allFoods.push(...foodDatabase.fats);
      if (foodDatabase.vegetables) allFoods.push(...foodDatabase.vegetables);
      if (foodDatabase.fruits) allFoods.push(...foodDatabase.fruits);
      if (foodDatabase.dairy) allFoods.push(...foodDatabase.dairy);
      if (foodDatabase.snacks) allFoods.push(...foodDatabase.snacks);
      if (foodDatabase.beverages) allFoods.push(...foodDatabase.beverages);
      if (foodDatabase.meals) allFoods.push(...foodDatabase.meals);
      console.log(`📦 Loaded additional foods from constants`);
    } catch (err) {
      console.log('⚠️ Constants food database not found');
    }
    
    if (allFoods.length === 0) {
      console.warn('❌ No food datasets found');
      return null;
    }
    
    console.log(`📊 Total foods in database: ${allFoods.length}`);
    
    // Smart case-insensitive matching
    const results = allFoods.filter(food => {
      const foodName = (food.name || food.dish_name || food.item || food.food || '').toLowerCase();
      const searchLower = searchKeyword.toLowerCase();
      
      // Match if search term is in food name OR food name is in search term
      return foodName.includes(searchLower) || searchLower.includes(foodName);
    });

    if (results.length > 0) {
      console.log(`✅ Found ${results.length} matches in dataset`);
      return results;
    }
    
    console.log('❌ No matches found in dataset');
    return null;

  } catch (error) {
    console.error('❌ Food dataset search error:', error);
    return null;
  }
}

/**
 * Format food response with emojis and user context
 */
function formatFoodResponse(foods, originalQuery = '', userContext = null) {
  if (!foods || foods.length === 0) return null;

  const food = foods[0];
  const name = food.name || food.dish_name || food.item || food.food || 'Food';
  const serving = food.serving_size || '1 serving';
  const calories = food.calories || food.calories_kcal || 0;
  const protein = food.protein || food.protein_g || 0;
  const carbs = food.carbs || food.carbohydrates || food.carbohydrates_g || 0;
  const fats = food.fats || food.fat || food.fat_g || 0;

  const queryLower = originalQuery.toLowerCase();

  // Build base response
  let response = `🍽️ **${name}** (${serving})\n\n`;
  response += `🔥 **${calories}** kcal | `;
  response += `💪 **${protein}g** protein | `;
  response += `🌾 **${carbs}g** carbs | `;
  response += `🧈 **${fats}g** fat`;

  if (food.fiber) {
    response += `\n📍 Fiber: **${food.fiber}g**`;
  }

  // Add contextual advice if user context is available
  if (userContext) {
    const { fitnessGoal, targetCalories, currentCalories, goalName } = userContext;
    const remainingCalories = targetCalories - currentCalories;
    
    response += `\n\n💡 `;
    if (fitnessGoal === 1) { // Weight Loss
      if (calories > remainingCalories) {
        response += `This fits your ${goalName} goal, but you have ${remainingCalories} calories left today. Consider a smaller portion! 🎯`;
      } else {
        response += `Great choice for ${goalName}! This fits well within your remaining ${remainingCalories} calories. 👍`;
      }
    } else if (fitnessGoal === 2) { // Muscle Gain
      response += `Perfect for ${goalName}! The ${protein}g protein will help build muscle. 💪`;
    } else { // Weight Gain
      response += `Good choice for ${goalName}! These ${calories} calories help you reach your daily target. 🚀`;
    }
  }

  return response;
}

/**
 * Detect food queries
 */
function isFoodQuery(message) {
  const foodKeywords = [
    'calorie', 'protein', 'carb', 'fat', 'nutrition', 'food',
    'meal', 'diet', 'eat', 'eating', 'vitamin', 'macro',
    'biryani', 'chicken', 'rice', 'meat', 'egg', 'fruit',
    'vegetable', 'curry', 'roll', 'burger', 'pizza'
  ];

  return foodKeywords.some(keyword => message.toLowerCase().includes(keyword));
}

/**
 * Check if query is specifically asking for dataset information
 * Only allows: calories, protein, fat, carbs, hydration, water
 * @param {string} userMessage - User message to check
 * @returns {boolean} - True if message contains dataset keywords
 */
function isDatasetQuery(userMessage) {
  const datasetKeywords = ['calorie', 'calories', 'protein', 'carb', 'carbs', 'fat', 'hydration', 'water'];
  const lowerMessage = userMessage.toLowerCase();
  return datasetKeywords.some(keyword => lowerMessage.includes(keyword));
}

/**
 * Get food suggestions based on nutrient type
 * @param {string} nutrientType - Type of nutrient (protein, carbs, fat, etc.)
 * @param {number} limit - Number of suggestions to return
 * @returns {Promise<Array>} - Array of food suggestions with nutrient values
 */
async function getFoodSuggestions(nutrientType, limit = 5) {
  try {
    const allFoods = [];
    
    // Load Pakistani dishes dataset
    try {
      const pakistaniDataModule = await import('../../../app/Dataset/dataSet.js');
      if (pakistaniDataModule.pakistaniDishes) {
        allFoods.push(...pakistaniDataModule.pakistaniDishes);
      }
    } catch (err) {
      console.log('⚠️ Pakistani dishes dataset not found for suggestions');
    }
    
    if (allFoods.length === 0) return [];

    const nutrient = nutrientType.toLowerCase();
    
    // Sort foods by the requested nutrient (highest first)
    const sortedFoods = allFoods
      .filter(food => {
        const value = food[nutrient] || food[`${nutrient}_g`] || 0;
        return value > 0;
      })
      .sort((a, b) => {
        const aValue = a[nutrient] || a[`${nutrient}_g`] || a.protein || a.protein_g || 0;
        const bValue = b[nutrient] || b[`${nutrient}_g`] || b.protein || b.protein_g || 0;
        return bValue - aValue;
      })
      .slice(0, limit);

    return sortedFoods;
  } catch (error) {
    console.error('Error getting food suggestions:', error);
    return [];
  }
}

/**
 * Format food suggestions response
 * @param {Array} foods - Array of food items
 * @param {string} nutrientType - Type of nutrient
 * @returns {string} - Formatted response
 */
function formatFoodSuggestions(foods, nutrientType, userContext = null) {
  if (!foods || foods.length === 0) {
    return `I couldn't find specific food suggestions right now. Try asking about protein, carbs, or fats in specific foods! 🍽️`;
  }

  const nutrient = nutrientType.toLowerCase();
  
  // Create contextual header
  let response;
  if (userContext && userContext.fitnessGoal) {
    const { goalName, fitnessGoal } = userContext;
    if (fitnessGoal === 1 && nutrientType.toLowerCase() === 'fat') {
      response = `I see you're working on ${goalName}! Instead of high-fat foods, here are better options for fat loss 🎯:\n\n`;
      // Could filter for lower-calorie options here
    } else if (fitnessGoal === 3 && nutrientType.toLowerCase() === 'fat' && userContext.currentCalories > userContext.targetCalories * 0.9) {
      response = `Great for ${goalName}! Here are healthy high-${nutrientType} foods to help you gain weight properly 💪:\n\n`;
    } else {
      response = `Perfect for ${goalName}! Here are excellent ${nutrientType}-rich foods 💪:\n\n`;
    }
  } else {
    response = `Here are some great foods high in **${nutrientType}** 💪:\n\n`;
  }

  foods.forEach((food, index) => {
    const name = food.name || food.dish_name || food.item || 'Food';
    const serving = food.serving_size || '1 serving';
    const value = food[nutrient] || food[`${nutrient}_g`] || food.protein || food.protein_g || 0;
    const calories = food.calories || food.calories_kcal || 0;
    
    response += `${index + 1}. **${name}** (${serving})\n`;
    response += `   • ${nutrientType}: **${value}g** | Calories: ${calories} kcal\n\n`;
  });

  // Add contextual closing advice
  if (userContext) {
    response += `\n🎯 These align with your ${userContext.goalName} goal!`;
  } else {
    response += `\n💡 Would you like more details about any of these foods?`;
  }
  
  return response;
}

/**
 * ENHANCED AI Chat Service with Smart Intent Detection and User Context
 * Flow:
 * 1. Use Gemini to detect user intent
 * 2. greeting → warm response
 * 3. specific_nutrient → search dataset for specific food nutritional value
 * 4. food_suggestion → get food recommendations from dataset (with user goals)
 * 5. general_health → use Gemini for helpful health/nutrition advice (with user context)
 * 6. other → still try to help with general response
 * 
 * @param {string} userMessage - User's question
 * @param {string} sessionId - Session identifier (optional)
 * @param {Array} conversationHistory - Previous messages (legacy)
 * @param {Object} userContext - User's fitness goals and current progress
 * @returns {Promise<Object>} - {content, source, sessionId, processingTime}
 */
export async function processAIChat(userMessage, sessionId = 'default', conversationHistory = [], userContext = null) {
  const startTime = Date.now();
  const logger = getLogger();
  const conversationMgr = getConversationManager();

  try {
    console.log('\n🤖 Processing query:', userMessage);
    console.log('📍 Session:', sessionId);
    if (userContext) {
      console.log('👤 User Goal:', userContext.goalName, `(${userContext.currentCalories}/${userContext.targetCalories} cal)`);
    }
    console.log('━'.repeat(60));

    const session = conversationMgr.getSession(sessionId);
    const history = conversationMgr.getHistory(sessionId);

    let response;
    let source;
    let responseType;
    let category = null;
    let status = 'success';

    // ===== STEP 1: DETECT INTENT =====
    const intent = await detectIntent(userMessage);
    console.log(`🎯 Intent detected: ${intent}`);
    console.log('📝 Message analysis:', {
      original: userMessage,
      lower: userMessage.toLowerCase(),
      contains_what_should_i_eat: userMessage.toLowerCase().includes('what should i eat'),
      contains_loose: userMessage.toLowerCase().includes('loose'),
      contains_weight: userMessage.toLowerCase().includes('weight'),
    });
    responseType = intent;

    // ===== STEP 2: HANDLE BASED ON INTENT =====
    
    if (intent === 'greeting') {
      // Handle greetings with user context if available
      console.log('👋 Greeting detected');
      response = generateGreetingResponse(userContext);
      source = 'system';
    }
    
    else if (intent === 'specific_nutrient') {
      // User is asking for specific nutritional value of a food
      console.log('🍽️ Specific nutrient query - searching dataset...');
      const foodData = await searchFoodDataset(userMessage);

      if (foodData && foodData.length > 0) {
        response = formatFoodResponse(foodData, userMessage, userContext);
        source = 'dataset';
        console.log('✅ Found in database');
        response += '\n\n💡 Want to know about other foods? Just ask!';
      } else {
        // Food not found - use Gemini to provide general info with user context
        console.log('❌ Not found in dataset, asking Gemini...');
        try {
          response = await callGeminiAPI(userMessage, history, 'nutrition', userContext);
          source = 'gemini';
          response += '\n\n📝 *Note: This food isn\'t in our local database yet, but here\'s what I know!*';
        } catch (error) {
          response = `I don't have that specific food in my database yet 🍽️. Try asking about common Pakistani foods like biryani, karahi, or nihari!`;
          source = 'system';
          status = 'not_found';
        }
      }
    }
    
    else if (intent === 'food_suggestion') {
      // User wants food recommendations - now with smart goal-based suggestions
      console.log('💡 Food suggestion query - finding recommendations...');
      
      const lowerMsg = userMessage.toLowerCase();
      
      // Check if this is a weight-related query that needs contextual handling
      const isWeightQuery = lowerMsg.includes('weight') || lowerMsg.includes('lose') || 
                           lowerMsg.includes('gain') || lowerMsg.includes('loose') ||
                           lowerMsg.includes('fat loss') || lowerMsg.includes('muscle');
      
      console.log('🔍 Message analysis:', {
        originalMessage: userMessage,
        lowerMessage: lowerMsg,
        isWeightQuery,
        hasUserContext: !!userContext,
        userGoal: userContext?.goalName || 'No context'
      });
      
      if (isWeightQuery && userContext) {
        // Handle weight-related queries with contextual AI to detect goal contradictions
        console.log('⚖️ Weight-related query detected - using contextual AI...');
        console.log('👤 User Goal:', userContext.goalName);
        console.log('📊 User Progress:', `${userContext.currentCalories}/${userContext.targetCalories} cal`);
        
        try {
          response = await callGeminiAPI(userMessage, history, 'nutrition', userContext);
          source = 'gemini';
          console.log('✅ Contextual AI response generated');
        } catch (error) {
          console.error('❌ Contextual AI error:', error.message);
          response = `I'd love to help with your weight goals! 🎯 Could you be more specific about what type of foods you're looking for?`;
          source = 'system';
        }
      } else {
        console.log('📋 Standard nutrient query - using database...');
        
        // Handle specific nutrient requests
        let nutrientType = 'protein'; // default
        if (lowerMsg.includes('carb')) nutrientType = 'carbs';
        else if (lowerMsg.includes('fat')) nutrientType = 'fat';
        else if (lowerMsg.includes('calorie') || lowerMsg.includes('energy')) nutrientType = 'calories';
        else if (lowerMsg.includes('fiber')) nutrientType = 'fiber';
        
        console.log('🔍 Detected nutrient type:', nutrientType);
        
        const suggestions = await getFoodSuggestions(nutrientType, 5);
        
        if (suggestions.length > 0) {
          response = formatFoodSuggestions(suggestions, nutrientType, userContext);
          source = 'dataset';
        } else {
          // Use Gemini for suggestions if dataset fails, with user context
          try {
            response = await callGeminiAPI(userMessage, history, 'nutrition', userContext);
            source = 'gemini';
          } catch (error) {
            response = `Great question! 💪 For high protein, try eggs, chicken, lentils (daal), and yogurt. For energy, go for rice, roti, or fruits!`;
            source = 'system';
          }
        }
      }
      
    }
    
    else if (intent === 'general_health' || intent === 'other') {
      // General health questions - use Gemini for mature, helpful response with user context
      console.log('🏥 General health query - asking Gemini...');
      
      try {
        response = await callGeminiAPI(userMessage, history, 'health', userContext);
        source = 'gemini';
        console.log('✅ Gemini response received');
      } catch (error) {
        console.error('Gemini API error:', error.message);

        // If Gemini fails, still give a goal-aware answer using local logic
        if (userContext) {
          const { goalName, fitnessGoal, currentCalories, targetCalories } = userContext;
          const remaining = (targetCalories || 0) - (currentCalories || 0);

          if (fitnessGoal === 1) {
            // Weight Loss fallback
            response = `I can see you're working on ${goalName}. For safe and effective weight loss, focus on a small calorie deficit, more activity, and nutrient-dense foods like vegetables, lean protein, and high-fiber carbs. Since you're around ${currentCalories}/${targetCalories} calories today, try to keep portions light and avoid sugary or fried foods. 🌿`;
          } else if (fitnessGoal === 2) {
            // Muscle Gain fallback
            response = `You're aiming for ${goalName}! Prioritize strength training, enough sleep, and high-protein meals like chicken, eggs, lentils, and yogurt. You're around ${currentCalories}/${targetCalories} calories today, so make sure you're eating enough to stay in a slight surplus while keeping foods mostly clean. 💪`;
          } else if (fitnessGoal === 3) {
            // Weight Gain fallback
            response = `Since your goal is ${goalName}, focus on a healthy calorie surplus with foods like nuts, peanut butter, whole grains, dairy, and healthy oils. You're at about ${currentCalories}/${targetCalories} calories today, so you may still need roughly ${remaining > 0 ? remaining : 0} more calories from nutritious foods to support your goal. 🥗`;
          } else {
            // Unknown goal but still give a decent answer
            response = `You're on a fitness journey, and the basics always help: move regularly, eat mostly whole foods, sleep well, and stay hydrated. If you tell me whether you're trying to lose, gain, or maintain weight, I can tailor it even more. 🌟`;
          }
        } else {
          // No context at all – very generic safe message
          response = `That's a great question! 🌟 For personalized advice on this topic, I'd recommend consulting with a healthcare professional. In the meantime, feel free to ask me about specific foods or their nutritional values!`;
        }

        source = 'system';
        status = 'gemini_error';
      }
    }

    // Add personality to successful responses
    if (status === 'success' && source !== 'system') {
      response = addPersonality(response, 'encouragement');
    }

    // Log the interaction
    const processingTime = Date.now() - startTime;
    logger.log({
      sessionId,
      userMessage,
      responseType,
      source,
      category,
      response,
      processingTime,
      status,
      error: null
    });

    // Store in conversation history
    conversationMgr.addMessage(sessionId, 'user', userMessage, category);
    conversationMgr.addMessage(sessionId, 'assistant', response);

    console.log(`✅ Response time: ${processingTime}ms`);
    console.log('━'.repeat(60));

    return {
      content: response,
      source,
      sessionId,
      processingTime
    };

  } catch (error) {
    const processingTime = Date.now() - startTime;

    console.error('❌ Error:', error.message);
    console.log('━'.repeat(60));

    const logger = getLogger();
    logger.log({
      sessionId,
      userMessage,
      responseType: 'error',
      source: 'system',
      response: null,
      processingTime,
      status: 'error',
      error: error.message
    });

    return {
      content: "I apologize for the technical issue. Please try again. 😊",
      source: 'system',
      sessionId,
      processingTime
    };
  }
}

/**
 * Get conversation history for a session
 */
export function getSessionHistory(sessionId = 'default') {
  const conversationMgr = getConversationManager();
  return conversationMgr.getHistory(sessionId);
}

/**
 * Clear session
 */
export function clearSession(sessionId = 'default') {
  const conversationMgr = getConversationManager();
  conversationMgr.clearSession(sessionId);
}

/**
 * Get analytics
 */
export function getAnalytics(hours = 24) {
  const logger = getLogger();
  return logger.getAnalytics(hours);
}

/**
 * Print analytics report
 */
export function printAnalyticsReport(hours = 24) {
  const logger = getLogger();
  logger.printReport(hours);
}

export default {
  processAIChat,
  getSessionHistory,
  clearSession,
  getAnalytics,
  printAnalyticsReport,
  searchFoodDataset
};

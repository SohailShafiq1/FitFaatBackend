#!/bin/bash

# 🤖 Enhanced ChatBot AI - Quick Test Script
# Run this after starting your backend server

echo "🚀 Testing Enhanced ChatBot AI with User Context..."
echo "=============================================="

# Test URL - adjust port if needed
BASE_URL="http://localhost:5000/api/chatbot"

# Test data for different user scenarios
echo ""
echo "📋 Test Scenarios:"
echo "1. Weight Loss User asking about fat gain (should redirect)"
echo "2. Muscle Gain User asking about protein (should encourage)"
echo "3. Food query with calorie context"
echo ""

echo "⚠️  IMPORTANT: Make sure to:"
echo "   1. Start your backend server: cd backend && npm run dev"
echo "   2. Have a test user account with fitness goals set"
echo "   3. Have some daily log entries for calorie progress"
echo ""

echo "📱 Test via Mobile App:"
echo "   • Open your React Native app"  
echo "   • Navigate to ChatBot screen"
echo "   • Try asking: 'How can I increase my fat intake?'"
echo "   • Check if AI responds based on your fitness goal"
echo ""

echo "🔍 What to Look For:"
echo "   ✅ AI mentions your specific fitness goal"
echo "   ✅ AI shows your current calorie progress"  
echo "   ✅ AI corrects inappropriate requests"
echo "   ✅ AI provides goal-aligned suggestions"
echo "   ✅ Professional, confident tone"
echo ""

echo "🎯 Example Expected Responses:"
echo ""
echo "Weight Loss User asks 'How to gain fat?':"
echo "   Expected: 'I see you're working on Weight Loss! Instead of gaining fat, let me suggest fat loss foods...'"
echo ""
echo "Muscle Gain User asks 'Need more protein':"
echo "   Expected: 'Perfect for Muscle Gain! Here are protein-rich foods: ...'"
echo ""

echo "✨ Enhanced ChatBot AI Ready for Testing!"
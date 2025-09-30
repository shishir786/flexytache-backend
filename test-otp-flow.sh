#!/bin/bash

# Simple API test for the improved OTP verification flow
BASE_URL="http://localhost:2500/api/v1/auth"
TEST_EMAIL="test@example.com"

echo "🧪 Testing Improved OTP Verification Flow (OTP Only)"
echo "=================================================="

# Step 1: Request forgot password
echo "Step 1: Requesting forgot password OTP..."
FORGOT_RESPONSE=$(curl -s -X POST "$BASE_URL/forgot-password" \
  -H "Content-Type: application/json" \
  -d "{\"email\": \"$TEST_EMAIL\"}")

echo "Forgot password response:"
echo "$FORGOT_RESPONSE" | jq '.'

# Extract test OTP if available (email service might be disabled for testing)
TEST_OTP=$(echo "$FORGOT_RESPONSE" | jq -r '.data.testOTP // empty')

if [ -n "$TEST_OTP" ]; then
  echo -e "\n📧 Test OTP extracted: $TEST_OTP"

  # Step 2: Verify OTP (improved - only OTP required!)
  echo -e "\nStep 2: Verifying OTP (OTP only - no email!)..."
  VERIFY_RESPONSE=$(curl -s -X POST "$BASE_URL/verify-reset-otp" \
    -H "Content-Type: application/json" \
    -d "{\"otp\": \"$TEST_OTP\"}")

  echo "Verify OTP response:"
  echo "$VERIFY_RESPONSE" | jq '.'

  # Extract reset token
  RESET_TOKEN=$(echo "$VERIFY_RESPONSE" | jq -r '.data.resetToken // empty')

  if [ -n "$RESET_TOKEN" ]; then
    echo -e "\n🔑 Reset token received!"

    # Step 3: Reset password
    echo -e "\nStep 3: Resetting password..."
    RESET_RESPONSE=$(curl -s -X POST "$BASE_URL/reset-password" \
      -H "Content-Type: application/json" \
      -d "{\"resetToken\": \"$RESET_TOKEN\", \"newPassword\": \"newPassword123\"}")

    echo "Reset password response:"
    echo "$RESET_RESPONSE" | jq '.'

    echo -e "\n✅ Complete forgot password flow test completed!"
  else
    echo -e "\n❌ Failed to get reset token"
  fi
else
  echo -e "\n⚠️  No test OTP available (email service might be properly configured)"
  echo "To test manually:"
  echo "1. Check your email for the OTP"
  echo "2. Use: curl -X POST '$BASE_URL/verify-reset-otp' -H 'Content-Type: application/json' -d '{\"otp\": \"YOUR_OTP\"}'"
fi

echo -e "\n🎯 Key Improvement: The verify-reset-otp endpoint now only requires 'otp' parameter!"
echo "No need to provide email twice - much better UX! 🚀"

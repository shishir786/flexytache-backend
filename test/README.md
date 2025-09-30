# Test Directory

This directory contains comprehensive test files for the Dalil Arehan backend application, following NestJS testing conventions.

## Test Structure

### 📁 Test Files

- **`mobile-helpers.spec.js`** - Unit tests for French mobile number validation utilities
- **`name-helpers.spec.js`** - Unit tests for name handling utilities (combine/split names)
- **`user.model.spec.js`** - Schema validation tests for User model
- **`auth.integration.spec.js`** - Integration tests for authentication functionality
- **`setup.spec.js`** - Test environment configuration and setup

## 🧪 Test Categories

### Unit Tests

- **Mobile Helpers**: Validates French mobile number formatting, normalization, and search queries
- **Name Helpers**: Tests name combination and splitting functionality
- **Model Validation**: Tests schema validation for French mobile numbers and required fields

### Integration Tests

- **Authentication**: Tests user registration, login, and provider upgrades
- **Database Operations**: Tests CRUD operations with proper mobile number handling
- **Business Logic**: Tests complete user workflows including duplicate prevention

## 🚀 Running Tests

### Prerequisites

```bash
npm install --save-dev jest @jest/globals
```

### Test Commands

```bash
# Run all tests
npm test

# Run specific test file
npm test mobile-helpers.spec.js

# Run tests in watch mode
npm test -- --watch

# Run tests with coverage
npm test -- --coverage
```

## 📋 Test Coverage Areas

### French Mobile Number Validation

- ✅ Validates +33 6/7 formats with spaces, dashes, or no separators
- ✅ Validates 06/07 formats with spaces, dashes, or no separators
- ✅ Rejects invalid prefixes (05, 08, 09)
- ✅ Rejects wrong country codes
- ✅ Rejects invalid lengths
- ✅ Handles edge cases and null/undefined inputs

### Mobile Number Utilities

- ✅ Normalization (all formats → 0612345678)
- ✅ Display formatting (0612345678 → 06 12 34 56 78)
- ✅ Search query generation (all possible format variants)
- ✅ Duplicate prevention across format variants

### Authentication Workflows

- ✅ User registration with French mobile validation
- ✅ User login with multiple mobile format support
- ✅ Provider upgrade with transaction safety
- ✅ Duplicate prevention for email and mobile
- ✅ Database cleanup during upgrades

### Name Management

- ✅ First name + last name combination
- ✅ Full name splitting back to components
- ✅ Compound names (Jean-Pierre, D'Artagnan)
- ✅ Edge cases and special characters

## 🔧 Test Configuration

### Environment Variables

Tests use separate environment variables to avoid conflicts with development:

- `MONGODB_URI_TEST` - Test database connection
- `NODE_ENV=test` - Test environment flag
- JWT secrets for token testing

### Database Isolation

- Each test suite uses its own database cleanup
- Tests are isolated and don't affect each other
- Transaction testing for complex operations

## 📊 Expected Test Results

All tests should pass with the current implementation:

- **Mobile Helpers**: ~20 test cases covering all validation scenarios
- **Name Helpers**: ~15 test cases covering name operations
- **User Model**: ~25 test cases covering schema validation
- **Auth Integration**: ~15 test cases covering complete workflows
- **Setup**: ~3 test cases validating environment configuration

## 🐛 Test Debugging

### Common Issues

1. **Database Connection**: Ensure MongoDB is running for integration tests
2. **Environment Variables**: Check test environment setup
3. **Async Operations**: Ensure proper async/await usage
4. **Database Cleanup**: Tests may fail if database isn't properly cleaned

### Debug Commands

```bash
# Run tests with verbose output
npm test -- --verbose

# Run specific test with debugging
npm test -- --testNamePattern="should validate French mobile"

# Run tests without coverage (faster)
npm test -- --no-coverage
```

## 📈 Continuous Integration

These tests are designed to run in CI/CD pipelines and provide comprehensive coverage of:

- Core business logic
- Data validation
- Database interactions
- Error handling
- Edge cases

Perfect for ensuring code quality and preventing regressions during development.

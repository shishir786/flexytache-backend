# Daliliah Backend API

A comprehensive Node.js/Express backend service for a service marketplace platform with booking management, payments, messaging, and more.

## Features

- **User Management** - Authentication, profiles, and role-based access
- **Service Marketplace** - Service categories, provider services, and bookings
- **Booking System** - User and provider booking management
- **Payment Processing** - Stripe integration for payments and payouts
- **Messaging** - Real-time conversations and notifications via Socket.IO
- **Reviews & Ratings** - Service review system
- **Loyalty Program** - Points and rewards system
- **Subscriptions** - Subscription management
- **Admin Dashboard** - Administrative controls and reporting
- **Legal Documents** - Terms, privacy policy management
- **Blog System** - Content management

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express 5
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT (Access & Refresh tokens)
- **Payment**: Stripe
- **Real-time**: Socket.IO
- **Email**: Nodemailer
- **File Upload**: Multer
- **Testing**: Jest & Supertest

## Prerequisites

- Node.js (v16 or higher)
- MongoDB
- pnpm (or npm/yarn)
- Stripe account

## Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd <project-directory>
```

2. Install dependencies:

```bash
pnpm install
```

3. Set up environment variables:

```bash
cp .env.example .env
```

4. Configure your `.env` file with the required values (see Configuration section below)

## Configuration

Create a `.env` file in the root directory with the following variables:

```env
# Server
PORT=2500
NODE_ENV=development

# Database
MONGODB_URI=your_mongodb_connection_string
DB_NAME=daliliah

# CORS
CORS_ORIGIN=*

# JWT Tokens
ACCESS_TOKEN_SECRET=your_access_token_secret
ACCESS_TOKEN_EXPIRY=1d
REFRESH_TOKEN_SECRET=your_refresh_token_secret
REFRESH_TOKEN_EXPIRY=10d
RESET_TOKEN_SECRET=your_reset_token_secret
OTP_SECRET=your_otp_secret

# Email Configuration
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password
EMAIL_FROM=noreply@yourdomain.com
CONTACT_EMAIL=contact@yourdomain.com

# Frontend URLs
FRONTEND_URL=http://localhost:3000
ADMIN_DASHBOARD_URL=http://localhost:5173

# Stripe
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
ONBOARDING_REFRESH_URL=http://localhost:3000/stripe/onboarding/refresh
ONBOARDING_RETURN_URL=http://localhost:3000/stripe/onboarding/return
CHECKOUT_SUCCESS_URL=http://localhost:3000/success
CHECKOUT_CANCEL_URL=http://localhost:3000/cancel
```

## Running the Application

### Development Mode

```bash
pnpm dev
```

### Production Mode

```bash
pnpm start
```

### Seed Admin User

```bash
pnpm admin:seed
```

## Testing

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests with coverage
pnpm test:coverage

# Run tests with verbose output
pnpm test:verbose
```

## API Endpoints

Base URL: `http://localhost:2500/api/v1`

### Main Routes

- `/admin` - Admin management
- `/auth` - Authentication (login, register, password reset)
- `/users` - User profiles and management
- `/services` - Service listings
- `/service-categories` - Service categories
- `/bookings` - User bookings
- `/provider-bookings` - Provider booking management
- `/provider-projects` - Provider projects
- `/subscriptions` - Subscription management
- `/reviews` - Reviews and ratings
- `/notes` - Notes management
- `/legal` - Legal documents (terms, privacy)
- `/blogs` - Blog posts
- `/payouts` - Payout management
- `/points` - Points system
- `/loyalty` - Loyalty program
- `/notifications` - User notifications
- `/transactions` - Transaction history
- `/reports` - Reporting and analytics
- `/conversations` - Messaging conversations
- `/messages` - Direct messages
- `/payment` - Payment processing
- `/contact` - Contact form submissions

### Static Assets

- `/api/v1/images` - Uploaded images
- `/api/v1/videos` - Uploaded videos

## Project Structure

```
├── src/
│   ├── admin/              # Admin management
│   ├── auth/               # Authentication
│   ├── blogs/              # Blog system
│   ├── contact/            # Contact forms
│   ├── conversation/       # Messaging conversations
│   ├── legalDocs/          # Legal documents
│   ├── loyalty/            # Loyalty program
│   ├── messages/           # Direct messaging
│   ├── middlewares/        # Express middlewares
│   ├── notes/              # Notes system
│   ├── notifications/      # Notifications
│   ├── payment-handle/     # Payment processing
│   ├── payouts/            # Payout management
│   ├── points/             # Points system
│   ├── providerBookings/   # Provider bookings
│   ├── providerProjects/   # Provider projects
│   ├── providerServices/   # Service listings
│   ├── reports/            # Reports & analytics
│   ├── reviews/            # Review system
│   ├── serviceCategories/  # Service categories
│   ├── socket/             # Socket.IO setup
│   ├── subscriptions/      # Subscriptions
│   ├── transactions/       # Transactions
│   ├── userBookings/       # User bookings
│   ├── users/              # User management
│   ├── utility/            # Utility functions
│   ├── app.js              # Express app setup
│   └── server.js           # Server entry point
├── public/
│   ├── images/             # Uploaded images
│   ├── videos/             # Uploaded videos
│   └── temp/               # Temporary files
├── test/                   # Test files
├── docs/                   # Documentation
└── package.json
```

## Error Handling

The API uses a global error handler that returns consistent error responses:

```json
{
  "success": false,
  "message": "Error message",
  "errors": [],
  "stack": "Stack trace (development only)"
}
```

## Security Features

- JWT-based authentication with access and refresh tokens
- Password hashing with bcrypt
- CORS configuration
- Cookie-based session management
- Environment variable protection
- Request body size limits

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

ISC

## Support

For support, email [CONTACT_EMAIL] or open an issue in the repository.

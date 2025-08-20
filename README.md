# Mini E-Commerce Application

A full-stack e-commerce application built with Node.js/Express backend and React frontend, featuring comprehensive testing, authentication, and order management.

## 🚀 Features

### Backend Features
- **Product Management**: Complete CRUD operations for products
- **User Authentication**: JWT-based authentication with role-based access control
- **Shopping Cart**: Cart management with discount codes and tax calculation
- **Order Processing**: Complete order lifecycle from cart to payment
- **Stock Management**: Real-time stock tracking and validation
- **Payment Processing**: Mock payment gateway integration
- **Admin Panel**: Admin-only endpoints for product and stock management

### Frontend Features
- **Shopping Cart Hook**: Custom React hook for cart management
- **Product Catalog**: Product listing with filtering and search
- **User Interface**: Clean, responsive UI components
- **Real-time Updates**: State synchronization across components

### Testing Coverage
- **Integration Tests**: Comprehensive API endpoint testing with supertest
- **Unit Tests**: Service layer and utility function testing
- **Authentication Tests**: JWT token validation and authorization testing
- **Order Flow Tests**: End-to-end order processing validation
- **Error Handling Tests**: Edge cases and error scenarios

## 🛠️ Tech Stack

### Backend
- **Node.js** with **TypeScript**
- **Express.js** framework
- **JWT** for authentication
- **bcryptjs** for password hashing
- **Jest** and **supertest** for testing
- **Helmet** for security headers
- **CORS** for cross-origin resource sharing
- **Morgan** for request logging

### Frontend
- **React** with **TypeScript**
- **Custom Hooks** for state management
- **Tailwind CSS** for styling
- **Testing Library** for component testing

## 📋 Prerequisites

- **Node.js** (v18 or higher)
- **pnpm** (recommended) or npm

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone <repository-url>
cd mini-ec
```

### 2. Install Dependencies

```bash
# Install dependencies for all workspaces
pnpm install
```

### 3. Environment Configuration

Copy the example environment file and configure your environment variables:

```bash
cp .env.example .env
```

**⚠️ IMPORTANT SECURITY NOTE**: Before deploying to production, you MUST:

1. **Change all default secrets** in the `.env` file
2. **Generate secure random strings** for JWT secrets
3. **Use a real database** instead of in-memory storage
4. **Configure proper CORS origins**
5. **Set up proper error monitoring**

### 4. Start Development Servers

```bash
# Start backend development server
cd apps/backend
pnpm dev

# In another terminal, start frontend development server
cd apps/frontend
pnpm dev
```

The backend will run on `http://localhost:3001` and frontend on `http://localhost:3000`.

## 🧪 Testing

### Run Backend Tests

```bash
cd apps/backend

# Run all tests
pnpm test

# Run tests with coverage
pnpm test:ci

# Run tests in watch mode
pnpm test:watch
```

### Run Frontend Tests

```bash
cd apps/frontend

# Run all tests
pnpm test

# Run tests with coverage
pnpm test:coverage
```

### Test Coverage

The application includes comprehensive test coverage:

- **Product API**: 45 integration tests covering all CRUD operations
- **Authentication API**: 44 tests covering user registration, login, and JWT validation
- **Order Flow**: 14 integration tests covering the complete order processing workflow
- **Shopping Cart Hook**: 45 unit tests covering all cart functionality
- **Error Handling**: Console logging, middleware, and error boundary tests

## 📚 API Documentation

### Authentication Endpoints

- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh JWT token
- `GET /api/auth/profile` - Get user profile (protected)

### Product Endpoints

- `GET /api/products` - Get all products (with filtering, pagination, search)
- `GET /api/products/:id` - Get single product
- `POST /api/products` - Create product (admin only)
- `PUT /api/products/:id` - Update product (admin only)
- `DELETE /api/products/:id` - Delete product (admin only)
- `GET /api/products/categories` - Get all categories
- `PATCH /api/products/:id/stock` - Update stock (admin only)
- `POST /api/products/bulk-price-update` - Bulk price update (admin only)

### Cart & Order Endpoints

- `POST /api/orders/cart/items` - Add item to cart
- `PUT /api/orders/cart/items/:id` - Update cart item quantity
- `DELETE /api/orders/cart/items/:id` - Remove item from cart
- `GET /api/orders/cart` - Get cart contents
- `POST /api/orders/cart/discount` - Apply discount code
- `POST /api/orders` - Create order from cart
- `GET /api/orders/:id` - Get order details
- `PUT /api/orders/:id` - Update order status
- `POST /api/orders/:id/payment` - Process payment
- `GET /api/orders/my-orders` - Get user's orders

## 🏗️ Project Structure

```
mini-ec/
├── apps/
│   ├── backend/           # Express.js API server
│   │   ├── src/
│   │   │   ├── controllers/   # Request handlers
│   │   │   ├── services/      # Business logic
│   │   │   ├── middlewares/   # Express middlewares
│   │   │   ├── routes/        # API routes
│   │   │   ├── types/         # TypeScript interfaces
│   │   │   └── __tests__/     # Test files
│   │   └── package.json
│   └── frontend/          # React application
│       ├── components/        # React components
│       ├── hooks/            # Custom React hooks
│       ├── types/            # TypeScript interfaces
│       └── __tests__/        # Test files
├── packages/
│   └── shared/           # Shared utilities and types
└── .env.example          # Environment variables template
```

## 🔒 Security Considerations

This is a **demo application** with several security considerations for production use:

### Current Security Measures
- ✅ JWT-based authentication
- ✅ Password hashing with bcryptjs
- ✅ CORS configuration
- ✅ Security headers with Helmet
- ✅ Input validation
- ✅ Error handling middleware
- ✅ Development secret warnings

### Required for Production
- 🔴 **Database**: Replace in-memory storage with persistent database
- 🔴 **Secrets**: Use strong, random JWT secrets (not default values)
- 🔴 **Environment**: Proper environment variable management
- 🔴 **Rate Limiting**: Implement API rate limiting
- 🔴 **HTTPS**: Use HTTPS in production
- 🔴 **Monitoring**: Add error monitoring and logging
- 🔴 **Validation**: Enhanced input validation and sanitization

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-feature`
3. Commit your changes: `git commit -am 'Add new feature'`
4. Push to the branch: `git push origin feature/new-feature`
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Built with modern React and Node.js best practices
- Comprehensive testing strategy with Jest and Testing Library
- TypeScript for enhanced developer experience
- Express.js ecosystem for robust backend architecture

## 📞 Support

If you encounter any issues or have questions, please create an issue in the GitHub repository.

---

**⚠️ DISCLAIMER**: This is a demonstration application. Before using in production, please implement proper security measures, use a real database, and follow production deployment best practices.
# FaceSmash – Backend API

A RESTful API built for **FaceSmash**, a social media application where users can create posts, connect with other users, and interact with their friends.

This backend handles user authentication, authorization, friend management, post management, and administrative operations.

## Live API

**Backend URL:** https://facesmash-backend-production.up.railway.app/

**Frontend Repository:** https://github.com/cavemenn/facesmash-frontend

**Backend Repository:** https://github.com/cavemenn/facesmash-backend

## Technologies Used

- **Node.js** – JavaScript runtime environment.
- **Express.js** – Backend framework for building RESTful APIs.
- **PostgreSQL** – Relational database for storing application data.
- **Supabase** – Database hosting and authentication services.
- **Supabase Auth** – User registration, login, password management, and JWT authentication.
- **pg** – PostgreSQL client for executing database queries.
- **Helmet** – Adds HTTP security headers.
- **CORS** – Controls cross-origin resource sharing.
- **dotenv** – Manages environment variables.

## Features

### Authentication
- User registration with email, password, and username.
- User login with email and password.
- Password hashing and management handled by Supabase Auth.
- JWT access token authentication.
- Protected API endpoints using authentication middleware.
- User identity verification through the `/whoami` endpoint.

### User Management
- Retrieve all registered users.
- Retrieve an individual user's information.
- View other users to discover potential friends.

### Friend Management
- Add another user as a friend.
- View the current user's friend list.
- Remove an existing friend.
- Prevent users from adding themselves or creating duplicate friendships.

### Post Management
- Create posts with a maximum content length of 250 characters.
- Support for Public and Friends-only post visibility.
- Retrieve posts based on visibility permissions.
- Edit your own posts.
- Delete your own posts.
- Administrators can manage posts according to their permissions.

### Administrative Features
- Role-based authorization (User / Admin).
- Ban users from accessing the application.
- Unban suspended users.
- Delete user accounts.
- Administrative endpoints protected by admin authorization middleware.

## Authentication

FaceSmash uses Supabase Auth to handle user authentication.

After successfully logging in, the backend returns an access token (JWT).

For protected endpoints, the client must include the token in the HTTP Authorization header.

```http
Authorization: Bearer YOUR_ACCESS_TOKEN
```

The authentication middleware verifies the token using Supabase and retrieves the corresponding user profile from the database.

The middleware also checks whether the account has been suspended.

Administrative endpoints require an additional authorization check to ensure that the authenticated user has the Admin role.

## API Endpoints

All API endpoints are prefixed with:

```text
https://facesmash-backend-production.up.railway.app/v1
```

### Authentication

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/signup` | Register a new account | Public |
| POST | `/login` | Log in to an account | Public |
| GET | `/whoami` | Retrieve the authenticated user's information | Authenticated |

### Users

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/users` | Retrieve all users | Authenticated |
| GET | `/users/:id` | Retrieve a specific user | Authenticated |

### Friends

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/friends` | Add a friend | Authenticated |
| GET | `/friends` | Retrieve the current user's friends | Authenticated |
| DELETE | `/friends/:id` | Remove a friend | Authenticated |

### Posts

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/posts` | Create a post | Authenticated |
| GET | `/posts` | Retrieve accessible posts | Authenticated |
| PATCH | `/posts/:id` | Edit a post | Authenticated |
| DELETE | `/posts/:id` | Delete a post | Authenticated |

### Administration

| Method | Endpoint | Description | Access |
|---|---|---|---|
| PATCH | `/admin/users/:id/ban` | Ban a user | Admin |
| PATCH | `/admin/users/:id/unban` | Unban a user | Admin |
| DELETE | `/admin/users/:id` | Delete a user | Admin |

## 🗄️ Database

FaceSmash uses PostgreSQL hosted on Supabase.

The main database tables are:

| Table | Description |
|---|---|
| `facesmash_users` | Stores user profiles, usernames, roles, and account status. |
| `facesmash_friendships` | Stores relationships between users. |
| `facesmash_posts` | Stores user posts, visibility settings, and timestamps. |

Supabase Auth maintains authentication credentials separately from the application user profiles.

User profiles are linked to Supabase Auth using UUIDs.

Row Level Security (RLS) is enabled on the application tables. Backend database operations are performed through PostgreSQL queries using the `pg` package.

## ⚙️ Environment Variables

Create a `.env` file in the project root directory.

```env
PORT=3000

SUPABASE_URL=your_supabase_project_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_SECRET_KEY=your_supabase_secret_key

DATABASE_URL=your_postgresql_connection_string

ALLOWED_ORIGIN=http://localhost:5173

BODY_SIZE_LIMIT=10kb
```

Replace the placeholder values with your own Supabase and PostgreSQL credentials.

**Important:** Never commit your `.env` file or expose your Supabase secret key in the frontend or public repository.

## 💻 Running Locally

### 1. Clone the repository

```bash
git clone https://github.com/cavemenn/facesmash-backend.git
```

### 2. Navigate into the project

```bash
cd facesmash-backend
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file and configure the required environment variables.

### 5. Start the server

```bash
node index.js
```

The backend will run locally at:

```text
http://localhost:3000
```

## 🚀 Deployment

The backend is deployed using **Railway**.

Railway hosts the Express application and provides the production environment variables.

The PostgreSQL database and authentication services are hosted on Supabase.

The frontend communicates with the deployed backend through HTTP requests.

## 🔒 Security Considerations

- Passwords are managed securely through Supabase Auth.
- JWT access tokens are required for protected endpoints.
- Authentication and authorization are handled through middleware.
- Admin-only operations require an Admin role.
- Suspended users are prevented from accessing protected resources.
- Helmet is used to add security-related HTTP headers.
- CORS restricts access to the configured frontend origin.
- Request body size is limited to reduce oversized payloads.
- SQL queries use parameterized inputs to help prevent SQL injection.

## 👨‍💻 Author

Developed as part of a full-stack web development project.

**FaceSmash** – A social media application built with React, Node.js, Express, PostgreSQL, and Supabase.
require('dotenv').config();
const express = require("express");
const cors = require('cors');
// const rateLimit = require('express-rate-limit');
const path = require('path');
const helmet = require('helmet');

const { verifySession, verifyAdmin } = require('./middleware')
const { ApiError, errorHandler } = require('./envelope')

const h = require('./handlers')

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: process.env.BODY_SIZE_LIMIT || '10kb' }));

// const generalLimiter = rateLimit({
//   windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
//   max: Number(process.env.RATE_LIMIT_MAX) || 250,
//   standardHeaders: true,
//   legacyHeaders: false,
//   message: {
//     success: false,
//     error: { status: 429, title: 'Too Many Requests', detail: 'Slow down and try again shortly.' },
//   },
// });

// const loginLimiter = rateLimit({
//   windowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
//   max: Number(process.env.LOGIN_RATE_LIMIT_MAX) || 10,
//   standardHeaders: true,
//   legacyHeaders: false,
//   message: {
//     success: false,
//     error: { status: 429, title: 'Too Many Requests', detail: 'Too many login attempts. Try again shortly.' },
//   },
// });

// app.use(generalLimiter);

const v1 = express.Router();

v1.post('/signup', h.signup);
v1.post('/login', h.login);

v1.get('/whoami', verifySession, h.whoami);

v1.post('/friends', verifySession, h.addFriend);
v1.delete('/friends/:id', verifySession, h.removeFriend);
v1.get('/friends', verifySession, h.getFriends);

v1.get('/users',verifySession, h.getAllUsers);
v1.get('/users/:id', verifySession, h.getUserById);

v1.post('/posts', verifySession, h.createPost);
v1.get('/posts', verifySession, h.getPosts);
v1.patch('/posts/:id', verifySession, h.editPost);
v1.delete('/posts/:id', verifySession, h.deletePost);

v1.patch('/admin/users/:id/ban', verifySession, verifyAdmin, h.banUser);
v1.patch('/admin/users/:id/unban', verifySession, verifyAdmin, h.unbanUser);
v1.delete('/admin/users/:id', verifySession, verifyAdmin, h.deleteUser);

app.use('/v1',v1);

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.use(errorHandler);

const PORT = process.env.PORT || 3000;
if (require.main === module) {
    app.listen(PORT, () => console.log(`FaceSmash backend listening on :${PORT}`))
}

module.exports = app;
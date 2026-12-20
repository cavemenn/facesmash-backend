const supabase = require('./supabaseClient');
const supabaseAdmin = require('./supabaseAdminClient')
const pool = require('./db');
const { sendSuccess, ApiError } = require('./envelope')
const {
    validateSignup,
    validateLogin
} = require('./validation');


async function signup(req, res, next){
    const { errors, clean } = validateSignup(req.body);
    if (errors.length) return next(new ApiError(400, 'Bad Request', errors.join('; ')));

    try {
        const { data, error } = await supabase.auth.signUp({
            email: clean.email,
            password: clean.password,
            options: {
                data: {
                    username: clean.username
                }
            }
        });

        if (error){
            if (error.message.includes('already registered')){
                return next(new ApiError(409, 'Conflict', 'Email already in use'));
            }
            return next(new ApiError(400, 'Bad Request', error.message));
        }

        return sendSuccess(res, {
            id: data.user.id,
            email: data.user.email,
            username: clean.username
        },{},201);

    } catch (err) {
        next(err);
    }
}

async function login(req, res, next) {
    const { errors, clean } = validateLogin(req.body);
    if (errors.length) return next(new ApiError(400, 'Bad Request', errors.join('; ')))
    
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: clean.email,
            password: clean.password,
        })

        if (error) return next(new ApiError(401, 'Unauthorized', ' Invalid email or password'));

        return sendSuccess(res, {
            user: {
                id: data.user.id,
                email: data.user.email,
            },
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token
        }, {}, 200)

    } catch (err){
        next(err);
    }
}

async function whoami(req, res) {
    return sendSuccess(res, { user: req.user })
}

async function addFriend(req, res, next){
    try {
        const userId = req.user.id;
        const friendId = req.body.friend_id;
        const uuidRegex =/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (typeof friendId !== 'string' || !friendId.trim()) {
            return next(new ApiError(400, 'Bad Request', 'Friend ID is required'))
        }

        if (!uuidRegex.test(friendId.trim())){
            return next(new ApiError(400, 'Bad Request', 'Invalid Friend ID'))
        }

        if (userId === friendId) return next(new ApiError(400, 'Bad Request', 'You cannot add yourself as a friend'));


        const { rows } = await pool.query(
            `SELECT id, is_banned FROM facesmash_users WHERE id = $1`,
            [friendId]
        )

        if (rows.length === 0) return next(new ApiError(404, 'Not Found', 'User does not exist'));

        if (rows[0].is_banned) return next(new ApiError(403, 'Forbidden', 'You cannot add a banned user as friend'));

        const existingFriendship = await pool.query(
            `SELECT id
            FROM facesmash_friendships
            WHERE (user_id = $1 AND friend_id = $2)
            OR (user_id = $2 AND friend_id = $1)`,
            [userId,friendId]
        );

        if (existingFriendship.rows.length>0){
            return next(new ApiError(409, 'Conflict', 'You are already friends with this user'))
        }

        const { rows: friendship } = await pool.query(
            `INSERT INTO facesmash_friendships (user_id, friend_id)
            VALUES ($1, $2)
            RETURNING id, user_id, friend_id, created_at`,
            [userId,friendId]
        )

        return sendSuccess(res, { friendship: friendship[0] }, {}, 201);

    } catch(err){
        next(err);
    }
}

async function removeFriend(req, res, next){
    try {
        const userId = req.user.id;
        const friendId = req.params.id;
        const uuidRegex =/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (typeof friendId !== 'string' || !friendId.trim()) {
            return next(new ApiError(400, 'Bad Request', 'Friend ID is required'))
        }

        if (!uuidRegex.test(friendId.trim())){
            return next(new ApiError(400, 'Bad Request', 'Invalid Friend ID'))
        }

        if (userId === friendId) return next(new ApiError(400, 'Bad Request', 'You cannot add unfriend yourself'));


        const { rows } = await pool.query(
            `DELETE FROM facesmash_friendships
            WHERE (user_id = $1 AND friend_id = $2)
            OR (user_id = $2 AND friend_id = $1)
            RETURNING id`,
            [userId, friendId]
        )

        if (rows.length === 0) return next(new ApiError(404, 'Not Found', 'Friendship does not exist'));

        return sendSuccess(res, {message: 'Friend removed successfully'});

    } catch(err){
        next(err);
    }
}

async function getFriends(req, res, next){
    try{
        const userId = req.user.id;

        const { rows } = await pool.query(
            `SELECT
                u.id,
                u.username,
                f.created_at as friends_since
            FROM facesmash_friendships f
            JOIN facesmash_users u
                ON u.id = CASE
                    WHEN f.user_id = $1 THEN f.friend_id
                    ELSE f.user_id
                END
            WHERE f.user_id = $1 OR f.friend_id = $1
            ORDER BY f.created_at DESC`,
            [userId]
        );

        return sendSuccess(res, { friends: rows });

    } catch(err){
        next(err);
    }
}

async function createPost(req, res, next) {
    try {
        const userId = req.user.id;
        const title = req.body?.title;
        const content = req.body?.content;
        const visibility = req.body?.visibility ?? 'Public';

        if (typeof title !== 'string' || !title.trim()){
            return next(new ApiError(400, 'Bad Request', 'Post title is required'))
        }

        if (title.trim().length > 100){
            return next(new ApiError(400, 'Bad Request', 'Post title cannot exceed 100 characters'))
        }

        if (typeof content !== 'string' || !content.trim()){
            return next(new ApiError(400, 'Bad Request', 'Post content is required'))
        }

        if (content.length > 250){
            return next(new ApiError(400, 'Bad Request', 'Post content cannot exceed 250 characters'))
        }

        if (typeof visibility !== 'string' || !['Public', 'Friends'].includes(visibility.trim())){
            return next(new ApiError(400, 'Bad Request', 'Visibility must be Public or Friends'))
        }

        const { rows } = await pool.query(
            `INSERT INTO facesmash_posts (user_id, title, content, visibility)
            VALUES ($1, $2, $3, $4)
            RETURNING id, user_id, title, content, visibility, created_at`,
            [userId,title.trim(),content.trim(),visibility.trim()]
        )

        return sendSuccess(res, { post: rows[0] }, {}, 201);

    } catch(err){
        next(err);
    }
}

async function getPosts(req, res, next) {
    try{
        const userId = req.user.id;
        const isAdmin = req.user.role === 'admin';

        const { rows } = await pool.query(
            `SELECT
                p.id,
                p.user_id,
                u.username,
                p.title,
                p.content,
                p.visibility,
                p.created_at
            FROM facesmash_posts p
            JOIN facesmash_users u
                ON u.id = p.user_id
            WHERE
                $2 = TRUE
                OR p.user_id = $1
                OR p.visibility = 'Public'
                OR (
                    p.visibility = 'Friends'
                    AND EXISTS (
                        SELECT 1
                        FROM facesmash_friendships f
                        WHERE
                            (f.user_id = $1 AND f.friend_id = p.user_id)
                            OR
                            (f.user_id = p.user_id AND f.friend_id = $1)
                    )
                )
            ORDER BY p.created_at DESC`,
            [userId, isAdmin]
        )

        return sendSuccess(res, { posts: rows });

    } catch(err){
        next(err);
    }
    
}

async function getAllUsers(req, res, next) {
    try {
        const search = req.query.search;

        if (search !== undefined && typeof search !== 'string') {
            return next(new ApiError(400, 'Bad Request', 'Search must be a valid string'))
        }

        let query = `
            SELECT id, username, created_at
            FROM facesmash_users
            `;

        const values = [];

        if (search && search.trim()){
            query += ` WHERE username ILIKE $1`;
            values.push(`%${search.trim()}%`);
        }

        query += ` ORDER BY username ASC`;

        const { rows } = await pool.query(query, values);

        // const { rows } = await pool.query(
        //     `SELECT id, username
        //     FROM facesmash_users
        //     ORDER BY username ASC`
        // )

        return sendSuccess(res, { users: rows })

    } catch(err){
        next(err);
    }
}

async function getUserById(req, res, next) {
    try{
        const userId = req.params.id;

        const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!uuidRegex.test(userId)){
            return next(new ApiError(400, 'Bad Request', 'Invalid User ID'))
        }

        const { rows } = await pool.query(
            `SELECT id, username, created_at
            FROM facesmash_users
            WHERE id = $1`,
            [userId]
        )

        if (rows.length === 0){
            return next(new ApiError(404, 'Not Found', 'User not found'))
        }

        sendSuccess(res, { user: rows[0] });
        
    } catch(err){
        next(err)
    }
}

async function banUser(req, res, next) {
    try {
        const targetUserId = req.params.id;
        if(targetUserId === req.user.id){
            return next(new ApiError(400, 'Bad Request', 'You cannot ban yourself'))
        }

        const { rows } = await pool.query(
            `UPDATE facesmash_users
            SET is_banned = TRUE
            WHERE id = $1
            RETURNING id, username, is_banned`,
            [targetUserId]
        )

        if (rows.length === 0){
            return next(new ApiError(404, 'Not Found', 'User does not exist'))
        }

        return sendSuccess(res, { users: rows[0] })
    } catch(err){
        next(err)
    }
}

async function unbanUser(req, res, next){
    try {
        const targetUserId = req.params.id;

        const { rows } = await pool.query(
            `UPDATE facesmash_users
            SET is_banned = FALSE
            WHERE id = $1
            RETURNING id, username, is_banned`,
            [targetUserId]
        )

        if (rows.length === 0){
            return next(new ApiError(404, 'Not Found', 'User does not exist'))
        }

        return sendSuccess(res, { users: rows[0] })
    } catch(err){
        next(err)
    }  
}

async function editPost(req, res, next){
    try{
        const postId = req.params.id;

        const { rows } = await pool.query(
            `SELECT id, user_id, title, content, visibility
            FROM facesmash_posts
            WHERE id = $1`,
            [postId]
        )

        if (rows.length === 0){
            return next(new ApiError(404, 'Not Found', 'Post does not exist'))
        }

        const post = rows[0];

        if (post.user_id !== req.user.id && req.user.role !== 'admin'){
            return next(new ApiError(403, 'Forbidden', 'You can only edit your own posts'))
        }

        const title = req.body?.title;
        const content = req.body?.content;
        const visibility = req.body?.visibility;

        if(title === undefined && content === undefined && visibility === undefined){
            return next(new ApiError(400, 'Bad Request', 'Provide content or visibility to update'))
        }

        if (title !== undefined && typeof title !== 'string'){
            return next(new ApiError(400, 'Bad Request', 'Title must be a string'))
        }

        const updatedTitle = title === undefined ? post.title : title.trim();

        if (content !== undefined && typeof content !== 'string'){
            return next(new ApiError(400, 'Bad Request', 'Content must be a string'))
        }

        const updatedContent = content === undefined ? post.content : content.trim();

        if(typeof updatedContent !== 'string' || !updatedContent || updatedContent.length > 250) {
            return next(new ApiError(400, 'Bad Request', 'Content must be between 1 and 250 characters'))
        }

        const updatedVisibility = visibility === undefined ? post.visibility : visibility;

        if (!['Public', 'Friends'].includes(updatedVisibility)){
            return next(new ApiError(400, 'Bad Request', 'Visibility must be Public or Friends'))
        }

        const result = await pool.query(
            `UPDATE facesmash_posts
            SET title = $1, content = $2, visibility = $3
            WHERE id = $4
            RETURNING id, user_id, title, content, visibility, created_at`,
            [updatedTitle, updatedContent, updatedVisibility, postId]
        )

        return sendSuccess(res, { post: result.rows[0] });

    } catch(err){
        next(err)
    }
}

async function deletePost(req, res, next){
    try{
        const postId = req.params.id;

        const { rows } = await pool.query(
            `SELECT id, user_id
            FROM facesmash_posts
            WHERE id = $1`,
            [postId]
        )

        if (rows.length === 0){
            return next(new ApiError(404, 'Not Found', 'Post does not exist'))
        }

        const post = rows[0];

        if (post.user_id !== req.user.id && req.user.role !== 'admin'){
            return next(new ApiError(403, 'Forbidden', 'You can only delete your own posts'))
        }

        const result = await pool.query(
            `DELETE FROM facesmash_posts
            WHERE id = $1
            RETURNING id, user_id`,
            [postId]
        )

        return sendSuccess(res, { deletePost: result.rows[0] })

    } catch(err){
        next(err)
    }
}

async function deleteUser(req, res, next) {
    try {
        const targetUserId = req.params.id;

        if (targetUserId === req.user.id){
            return next(new ApiError(400, 'Bad Request', 'You cannot delete your own account'))
        }

        const { rows } = await pool.query(
            `SELECT id, username
            FROM facesmash_users
            WHERE id=$1`,
            [targetUserId]
        )

        if (rows.length === 0){
            return next(new ApiError(404, 'Not Found', 'User does not exist'))
        }

        const { error } = await supabaseAdmin.auth.admin.deleteUser(
            targetUserId
        );

        if (error){
            console.error(error);

            return next(new ApiError(500, 'Internal Server Error', 'Unable to delete user account'))
        }

        return sendSuccess(res, { deleted_user: rows[0] })

    } catch(err){
        next(err)
    }
}


module.exports = {
    signup,
    login,
    whoami,
    addFriend,
    removeFriend,
    getFriends,
    createPost,
    getPosts,
    getAllUsers,
    getUserById,
    banUser,
    unbanUser,
    editPost,
    deletePost,
    deleteUser
};
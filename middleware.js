const supabase = require('./supabaseClient')
const pool = require('./db')
const { ApiError } = require('./envelope')

async function verifySession(req, res, next){
    try{
        const header = req.headers.authorization;
        if (!header) return next(new ApiError(401, 'Unauthorized', 'Missing Authorization Header'));
        
        const token = header.split(' ')[1];

        const { data, error }= await supabase.auth.getUser(token);
        if (error || !data.user){
            return next(new ApiError(401, 'Unauthorized', 'Invalid or expired session'))
        }

        const { rows } = await pool.query(
            `SELECT id, username, role, is_banned
            FROM facesmash_users
            WHERE id = $1`,
            [data.user.id]
        );

        if (rows.length === 0){
            return next(new ApiError(401,'Unauthorized','User profile not found'))
        }

        const user = rows[0];

        if (user.is_banned){
            return next(new ApiError(403, 'Forbidden', 'Your account has been suspended'))
        }

        req.user = user;
        next();
    } catch (err){
        next(err);
    }
}

async function verifyAdmin(req, res, next) {
    if (req.user.role !== 'admin'){
        return next(new ApiError(403, 'Forbidden', 'Admin access required'))
    }
    next();
}

module.exports = {
    verifySession,
    verifyAdmin
};
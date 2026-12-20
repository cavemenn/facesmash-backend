function sanitizeText(input) {
  if (typeof input !== 'string') return input;
  return input
    .trim()                    // drop leading/trailing whitespace
    .replace(/\s+/g, ' ')      // collapse repeated whitespace into one space
    .replace(/<[^>]*>/g, '');  // strip anything that looks like an HTML tag
}

function validateSignup(body) {
    const errors = [];
    const email = sanitizeText(body.email);
    const username = sanitizeText(body.username);
    const password = body.password;

    if (!email) {
        errors.push('Email is required');
    }

    if (!username) {
        errors.push('Username is required');
    }

    if (typeof password !== 'string' || password.length < 8) {
        errors.push('Password must be at least 8 characters');
    } else if (!/[0-9]/.test(password)){
        errors.push('Password must contain at least one number');
    } else if (!/[^A-Za-z0-9]/.test(password)){
        errors.push('Password must contain at least one special character'); 
    }
    return { errors, clean: {email,username,password}};
}

function validateLogin(body) {
    const errors = [];
    const email = sanitizeText(body.email);
    const password = body.password;

    if(!email || !password) {
        errors.push('Email and Password are required');
    }
    return { errors, clean: {email,password}}
}

module.exports = {
    sanitizeText,
    validateSignup,
    validateLogin,
}
const jwt = require('jsonwebtoken');
const { User } = require('../models');

async function getUser(token) {
  if (!token) return null;
  try {
    const cleanToken = token.replace('Bearer ', '');
    const decoded = jwt.verify(cleanToken, process.env.JWT_SECRET, { algorithms: ['HS256'] });

    // Client-credential token — no DB lookup needed
    if (decoded.type === 'client') {
      return { isClient: true, clientId: decoded.clientId };
    }

    return await User.findByPk(decoded.id);
  } catch {
    return null;
  }
}

module.exports = { getUser };

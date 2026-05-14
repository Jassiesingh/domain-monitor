const prisma = require("../config/prisma");
const authService = require("../services/authService");
const AppError = require("../utils/AppError");

const getBearerToken = (authorizationHeader) => {
  if (!authorizationHeader || typeof authorizationHeader !== "string") {
    throw new AppError("Authorization header is required.", 401);
  }

  const [scheme, token] = authorizationHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    throw new AppError("Authorization header must use the Bearer scheme.", 401);
  }

  return token;
};

const requireAuth = async (req, _res, next) => {
  const token = getBearerToken(req.headers.authorization);
  const payload = authService.verifyAuthToken(token);

  const user = await prisma.user.findUnique({
    where: {
      id: payload.sub,
    },
    select: {
      id: true,
      name: true,
      email: true,
      isVerified: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 401);
  }

  req.user = user;
  next();
};

module.exports = {
  requireAuth,
};

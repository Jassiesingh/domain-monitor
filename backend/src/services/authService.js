const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
const { BCRYPT_SALT_ROUNDS, JWT_EXPIRES_IN, JWT_SECRET } = require("../config/auth");
const AppError = require("../utils/AppError");

const normalizeEmail = (email) => {
  if (typeof email !== "string" || email.trim().length === 0) {
    throw new AppError("email is required.", 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(normalizedEmail)) {
    throw new AppError("Please provide a valid email address.", 400);
  }

  return normalizedEmail;
};

const validatePassword = (password) => {
  if (typeof password !== "string" || password.length < 8) {
    throw new AppError("password must be at least 8 characters long.", 400);
  }

  return password;
};

const ensureJwtSecret = () => {
  if (!JWT_SECRET) {
    throw new AppError("JWT_SECRET is not configured.", 500);
  }
};

const buildAuthToken = (user) => {
  ensureJwtSecret();

  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
    },
  );
};

const registerUser = async ({ email, password }) => {
  const normalizedEmail = normalizeEmail(email);
  const validatedPassword = validatePassword(password);

  const existingUser = await prisma.user.findUnique({
    where: {
      email: normalizedEmail,
    },
  });

  if (existingUser) {
    throw new AppError("A user with this email already exists.", 409);
  }

  const hashedPassword = await bcrypt.hash(validatedPassword, BCRYPT_SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      password: hashedPassword,
    },
    select: {
      id: true,
      email: true,
      createdAt: true,
    },
  });

  return user;
};

const loginUser = async ({ email, password }) => {
  const normalizedEmail = normalizeEmail(email);
  const validatedPassword = validatePassword(password);

  const user = await prisma.user.findUnique({
    where: {
      email: normalizedEmail,
    },
  });

  if (!user) {
    throw new AppError("Invalid email or password.", 401);
  }

  const isPasswordValid = await bcrypt.compare(validatedPassword, user.password);

  if (!isPasswordValid) {
    throw new AppError("Invalid email or password.", 401);
  }

  const token = buildAuthToken(user);

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt,
    },
  };
};

const verifyAuthToken = (token) => {
  ensureJwtSecret();

  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (_error) {
    throw new AppError("Invalid or expired authentication token.", 401);
  }
};

module.exports = {
  loginUser,
  registerUser,
  verifyAuthToken,
};

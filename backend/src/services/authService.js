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

const normalizeName = (name) => {
  if (name === undefined || name === null || String(name).trim().length === 0) {
    return null;
  }

  const normalizedName = String(name).trim();

  if (normalizedName.length > 80) {
    throw new AppError("name must be 80 characters or fewer.", 400);
  }

  return normalizedName;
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

const getCurrentUserProfile = async (userId) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  return user;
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
      name: true,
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
      name: user.name ?? null,
      email: user.email,
      createdAt: user.createdAt,
    },
  };
};

const updateUserProfile = async (userId, { name, email }) => {
  const normalizedEmail = normalizeEmail(email);
  const normalizedName = normalizeName(name);

  const existingUser = await prisma.user.findFirst({
    where: {
      email: normalizedEmail,
      id: {
        not: userId,
      },
    },
    select: {
      id: true,
    },
  });

  if (existingUser) {
    throw new AppError("A user with this email already exists.", 409);
  }

  return prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      name: normalizedName,
      email: normalizedEmail,
    },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
    },
  });
};

const updateUserPassword = async (
  userId,
  { currentPassword, newPassword, confirmPassword },
) => {
  const validatedCurrentPassword = validatePassword(currentPassword);
  const validatedNewPassword = validatePassword(newPassword);

  if (validatedNewPassword !== confirmPassword) {
    throw new AppError("New password and confirmation must match.", 400);
  }

  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  const isCurrentPasswordValid = await bcrypt.compare(
    validatedCurrentPassword,
    user.password,
  );

  if (!isCurrentPasswordValid) {
    throw new AppError("Current password is incorrect.", 401);
  }

  const hashedPassword = await bcrypt.hash(validatedNewPassword, BCRYPT_SALT_ROUNDS);

  await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      password: hashedPassword,
    },
  });

  return { message: "Password updated successfully." };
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
  getCurrentUserProfile,
  loginUser,
  registerUser,
  updateUserPassword,
  updateUserProfile,
  verifyAuthToken,
};

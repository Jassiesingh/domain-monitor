const authService = require("../services/authService");

const register = async (req, res) => {
  const { email, password } = req.body || {};
  const user = await authService.registerUser({ email, password });

  return res.status(201).json({
    message: "User registered successfully.",
    user,
  });
};

const login = async (req, res) => {
  const { email, password } = req.body || {};
  const result = await authService.loginUser({ email, password });

  return res.json(result);
};

const getProfile = async (req, res) => {
  const user = await authService.getCurrentUserProfile(req.user.id);

  return res.json(user);
};

const updateProfile = async (req, res) => {
  const { name, email } = req.body || {};
  const user = await authService.updateUserProfile(req.user.id, { name, email });

  return res.json({
    message: "Profile updated successfully.",
    user,
  });
};

const updatePassword = async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  const result = await authService.updateUserPassword(req.user.id, {
    currentPassword,
    newPassword,
    confirmPassword,
  });

  return res.json(result);
};

module.exports = {
  getProfile,
  login,
  register,
  updatePassword,
  updateProfile,
};

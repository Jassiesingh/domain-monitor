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

module.exports = {
  login,
  register,
};

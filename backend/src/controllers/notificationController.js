const notificationService = require("../services/notificationService");

const getNotifications = async (req, res) => {
  const result = await notificationService.listNotifications(req.user.id, {
    limit: req.query.limit,
  });

  return res.json(result);
};

const markNotificationAsRead = async (req, res) => {
  const notification = await notificationService.markNotificationAsRead(
    req.user.id,
    req.params.id,
  );

  return res.json({ notification });
};

const markAllNotificationsAsRead = async (req, res) => {
  const result = await notificationService.markAllNotificationsAsRead(req.user.id);

  return res.json(result);
};

module.exports = {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
};

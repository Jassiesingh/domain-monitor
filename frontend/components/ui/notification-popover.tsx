"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type InAppNotification,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export type Notification = {
  id: string;
  type?: string;
  title: string;
  description: string;
  timestamp: Date;
  read: boolean;
};

interface NotificationItemProps {
  notification: Notification;
  index: number;
  onMarkAsRead: (id: string) => void;
  textColor?: string;
  hoverBgColor?: string;
  dotColor?: string;
}

const mapApiNotification = (notification: InAppNotification): Notification => {
  const timestamp = new Date(notification.createdAt);

  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    description: notification.message,
    timestamp: Number.isNaN(timestamp.getTime()) ? new Date() : timestamp,
    read: Boolean(notification.readAt),
  };
};

const formatNotificationTimestamp = (timestamp: Date) =>
  timestamp.toLocaleString([], {
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
  });

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Notifications are unavailable.";

const NotificationItem = ({
  notification,
  index,
  onMarkAsRead,
  textColor = "text-white",
  dotColor = "bg-white",
  hoverBgColor = "hover:bg-[#ffffff37]",
}: NotificationItemProps) => (
  <motion.div
    initial={{ opacity: 0, x: 20, filter: "blur(10px)" }}
    animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
    transition={{ duration: 0.3, delay: index * 0.04 }}
    key={notification.id}
    className={cn(`cursor-pointer p-4 transition-colors ${hoverBgColor}`)}
    onClick={() => onMarkAsRead(notification.id)}
  >
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        {!notification.read && (
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />
        )}
        <h4 className={`truncate text-sm font-medium ${textColor}`}>
          {notification.title}
        </h4>
      </div>

      <span className={`shrink-0 text-xs opacity-70 ${textColor}`}>
        {formatNotificationTimestamp(notification.timestamp)}
      </span>
    </div>
    <p className={`mt-1 text-xs leading-5 opacity-70 ${textColor}`}>
      {notification.description}
    </p>
  </motion.div>
);

interface NotificationListProps {
  notifications: Notification[];
  onMarkAsRead: (id: string) => void;
  textColor?: string;
  hoverBgColor?: string;
  dividerColor?: string;
}

const NotificationList = ({
  notifications,
  onMarkAsRead,
  textColor,
  hoverBgColor,
  dividerColor = "divide-gray-200/40",
}: NotificationListProps) => (
  <div className={`divide-y ${dividerColor}`}>
    {notifications.map((notification, index) => (
      <NotificationItem
        key={notification.id}
        notification={notification}
        index={index}
        onMarkAsRead={onMarkAsRead}
        textColor={textColor}
        hoverBgColor={hoverBgColor}
      />
    ))}
  </div>
);

interface NotificationPopoverProps {
  notifications?: Notification[];
  onNotificationsChange?: (notifications: Notification[]) => void;
  useRemoteData?: boolean;
  buttonClassName?: string;
  popoverClassName?: string;
  textColor?: string;
  hoverBgColor?: string;
  dividerColor?: string;
  headerBorderColor?: string;
}

export const NotificationPopover = ({
  notifications: initialNotifications,
  onNotificationsChange,
  useRemoteData,
  buttonClassName = "h-10 w-10 rounded-xl bg-[#11111198] shadow-[0_0_20px_rgba(0,0,0,0.2)] hover:bg-[#111111d1]",
  popoverClassName = "bg-[#11111198] backdrop-blur-sm",
  textColor = "text-white",
  hoverBgColor = "hover:bg-[#ffffff37]",
  dividerColor = "divide-gray-200/40",
  headerBorderColor = "border-gray-200/50",
}: NotificationPopoverProps) => {
  const shouldUseRemoteData = useRemoteData ?? initialNotifications === undefined;
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>(
    initialNotifications ?? [],
  );
  const [isLoading, setIsLoading] = useState(shouldUseRemoteData);
  const [error, setError] = useState<string | null>(null);

  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  const loadNotifications = useCallback(async () => {
    if (!shouldUseRemoteData) {
      return;
    }

    try {
      setIsLoading(true);
      const result = await fetchNotifications();
      const mappedNotifications = result.notifications.map(mapApiNotification);
      setNotifications(mappedNotifications);
      onNotificationsChange?.(mappedNotifications);
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [onNotificationsChange, shouldUseRemoteData]);

  useEffect(() => {
    if (initialNotifications === undefined) {
      return;
    }

    setNotifications(initialNotifications);
    setIsLoading(false);
    setError(null);
  }, [initialNotifications]);

  useEffect(() => {
    if (!shouldUseRemoteData) {
      return undefined;
    }

    void loadNotifications();

    const intervalId = window.setInterval(() => {
      void loadNotifications();
    }, 30000);
    const handleWindowFocus = () => {
      void loadNotifications();
    };

    window.addEventListener("focus", handleWindowFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [loadNotifications, shouldUseRemoteData]);

  useEffect(() => {
    if (isOpen && shouldUseRemoteData) {
      void loadNotifications();
    }
  }, [isOpen, loadNotifications, shouldUseRemoteData]);

  const toggleOpen = () => setIsOpen((current) => !current);

  const markAllAsRead = async () => {
    if (unreadCount === 0) {
      return;
    }

    const previousNotifications = notifications;
    const updatedNotifications = notifications.map((notification) => ({
      ...notification,
      read: true,
    }));

    setNotifications(updatedNotifications);
    onNotificationsChange?.(updatedNotifications);

    if (!shouldUseRemoteData) {
      return;
    }

    try {
      await markAllNotificationsRead();
      setError(null);
    } catch (markError) {
      setNotifications(previousNotifications);
      onNotificationsChange?.(previousNotifications);
      setError(getErrorMessage(markError));
    }
  };

  const markAsRead = async (id: string) => {
    const targetNotification = notifications.find((notification) => notification.id === id);

    if (!targetNotification || targetNotification.read) {
      return;
    }

    const previousNotifications = notifications;
    const updatedNotifications = notifications.map((notification) =>
      notification.id === id ? { ...notification, read: true } : notification,
    );

    setNotifications(updatedNotifications);
    onNotificationsChange?.(updatedNotifications);

    if (!shouldUseRemoteData) {
      return;
    }

    try {
      await markNotificationRead(id);
      setError(null);
    } catch (markError) {
      setNotifications(previousNotifications);
      onNotificationsChange?.(previousNotifications);
      setError(getErrorMessage(markError));
    }
  };

  return (
    <div className={`relative ${textColor}`}>
      <Button
        onClick={toggleOpen}
        size="icon"
        className={cn("relative", buttonClassName)}
        aria-label="Open notifications"
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <div className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full border border-gray-800 bg-black px-1 text-[10px] font-semibold text-white">
            {badgeLabel}
          </div>
        )}
      </Button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={cn(
              "absolute right-0 z-20 mt-2 max-h-[400px] w-80 overflow-y-auto rounded-xl shadow-lg",
              popoverClassName,
            )}
          >
            <div
              className={`flex items-center justify-between border-b p-4 ${headerBorderColor}`}
            >
              <h3 className="text-sm font-medium">Notifications</h3>
              <Button
                onClick={markAllAsRead}
                variant="ghost"
                size="sm"
                disabled={unreadCount === 0}
                className={`text-xs ${hoverBgColor} hover:text-white disabled:pointer-events-none disabled:opacity-50`}
              >
                Mark all as read
              </Button>
            </div>

            {isLoading ? (
              <p className={`p-4 text-sm opacity-70 ${textColor}`}>Loading...</p>
            ) : error ? (
              <p className="m-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            ) : notifications.length > 0 ? (
              <NotificationList
                notifications={notifications}
                onMarkAsRead={markAsRead}
                textColor={textColor}
                hoverBgColor={hoverBgColor}
                dividerColor={dividerColor}
              />
            ) : (
              <p className={`p-4 text-sm opacity-70 ${textColor}`}>
                No notifications yet.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

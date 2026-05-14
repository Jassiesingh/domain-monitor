import { NotificationPopover } from "@/components/ui/notification-popover";

const NotificationPopoverDemo = () => {
  return (
    <NotificationPopover
      useRemoteData={false}
      notifications={[
        {
          id: "demo-1",
          title: "Monitor created",
          description: "example.com is now being checked.",
          timestamp: new Date(),
          read: false,
        },
      ]}
    />
  );
};

export { NotificationPopoverDemo };

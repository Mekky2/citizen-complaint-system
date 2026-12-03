'use client';

import {
  type NotificationData,
  Notifications,
  type NotificationsProps,
  notifications,
} from '@mantine/notifications';

export const BaseNotifications = Notifications;
export type BaseNotificationsProps = NotificationsProps;
export type BaseNotificationData = NotificationData;

export const baseNotify = notifications;

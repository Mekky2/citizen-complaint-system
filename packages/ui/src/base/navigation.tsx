'use client';

import {
  NavLink,
  type NavLinkProps,
  Tabs,
  type TabsListProps,
  type TabsPanelProps,
  type TabsProps,
  type TabsTabProps,
} from '@mantine/core';

export const BaseNavLink = NavLink;
export type BaseNavLinkProps = NavLinkProps;

export const BaseTabs = Tabs;
export const BaseTabsList = Tabs.List;
export const BaseTabsTab = Tabs.Tab;
export const BaseTabsPanel = Tabs.Panel;
export type BaseTabsProps = TabsProps;
export type BaseTabsListProps = TabsListProps;
export type BaseTabsTabProps = TabsTabProps;
export type BaseTabsPanelProps = TabsPanelProps;

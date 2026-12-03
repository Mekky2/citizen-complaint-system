'use client';

import {
  AppShell,
  type AppShellAsideProps,
  type AppShellFooterProps,
  type AppShellHeaderProps,
  type AppShellMainProps,
  type AppShellNavbarProps,
  type AppShellProps,
  type AppShellSectionProps,
  Box,
  type BoxProps,
  Container,
  type ContainerProps,
  Divider,
  type DividerProps,
  Grid,
  type GridColProps,
  type GridProps,
  Group,
  type GroupProps,
  ScrollArea,
  type ScrollAreaProps,
  SimpleGrid,
  type SimpleGridProps,
  Stack,
  type StackProps,
} from '@mantine/core';

export const BaseBox = Box;
export type BaseBoxProps = BoxProps;

export const BaseStack = Stack;
export type BaseStackProps = StackProps;

export const BaseGroup = Group;
export type BaseGroupProps = GroupProps;

export const BaseSimpleGrid = SimpleGrid;
export type BaseSimpleGridProps = SimpleGridProps;

export const BaseGrid = Grid;
export const BaseGridCol = Grid.Col;
export type BaseGridProps = GridProps;
export type BaseGridColProps = GridColProps;

export const BaseContainer = Container;
export type BaseContainerProps = ContainerProps;

export const BaseAppShell = AppShell;
export const BaseAppShellHeader = AppShell.Header;
export const BaseAppShellNavbar = AppShell.Navbar;
export const BaseAppShellMain = AppShell.Main;
export const BaseAppShellAside = AppShell.Aside;
export const BaseAppShellFooter = AppShell.Footer;
export const BaseAppShellSection = AppShell.Section;
export type BaseAppShellProps = AppShellProps;
export type BaseAppShellHeaderProps = AppShellHeaderProps;
export type BaseAppShellNavbarProps = AppShellNavbarProps;
export type BaseAppShellMainProps = AppShellMainProps;
export type BaseAppShellAsideProps = AppShellAsideProps;
export type BaseAppShellFooterProps = AppShellFooterProps;
export type BaseAppShellSectionProps = AppShellSectionProps;

export const BaseDivider = Divider;
export type BaseDividerProps = DividerProps;

export const BaseScrollArea = ScrollArea;
export type BaseScrollAreaProps = ScrollAreaProps;

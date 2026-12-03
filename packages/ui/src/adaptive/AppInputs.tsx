'use client';

import {
  BasePasswordInput,
  type BasePasswordInputProps,
  BaseSelect,
  type BaseSelectProps,
  BaseTextarea,
  type BaseTextareaProps,
  BaseTextInput,
  type BaseTextInputProps,
} from '../base';
import classes from './AppInputs.module.css';

export type AppTextInputProps = BaseTextInputProps;
export type AppPasswordInputProps = BasePasswordInputProps;
export type AppTextareaProps = BaseTextareaProps;
export type AppSelectProps = BaseSelectProps;

export function AppTextInput(props: AppTextInputProps) {
  return (
    <BaseTextInput
      {...props}
      classNames={{
        label: classes['label'] ?? '',
        description: classes['description'] ?? '',
        input: classes['input'] ?? '',
        error: classes['error'] ?? '',
        ...props.classNames,
      }}
    />
  );
}

export function AppPasswordInput(props: AppPasswordInputProps) {
  return (
    <BasePasswordInput
      {...props}
      classNames={{
        label: classes['label'] ?? '',
        description: classes['description'] ?? '',
        input: classes['input'] ?? '',
        error: classes['error'] ?? '',
        ...props.classNames,
      }}
    />
  );
}

export function AppTextarea(props: AppTextareaProps) {
  return (
    <BaseTextarea
      minRows={props.minRows ?? 3}
      {...props}
      classNames={{
        label: classes['label'] ?? '',
        description: classes['description'] ?? '',
        input: classes['textareaInput'] ?? '',
        error: classes['error'] ?? '',
        ...props.classNames,
      }}
    />
  );
}

export function AppSelect(props: AppSelectProps) {
  return (
    <BaseSelect
      {...props}
      classNames={{
        label: classes['label'] ?? '',
        description: classes['description'] ?? '',
        input: classes['input'] ?? '',
        error: classes['error'] ?? '',
        ...props.classNames,
      }}
    />
  );
}

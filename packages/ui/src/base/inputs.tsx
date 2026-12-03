'use client';

import {
  PasswordInput,
  type PasswordInputProps,
  Select,
  type SelectProps,
  Textarea,
  type TextareaProps,
  TextInput,
  type TextInputProps,
} from '@mantine/core';
import {
  Dropzone,
  type DropzoneProps,
  type FileRejection,
  type FileWithPath,
  IMAGE_MIME_TYPE,
} from '@mantine/dropzone';

export const BaseTextInput = TextInput;
export type BaseTextInputProps = TextInputProps;

export const BasePasswordInput = PasswordInput;
export type BasePasswordInputProps = PasswordInputProps;

export const BaseTextarea = Textarea;
export type BaseTextareaProps = TextareaProps;

export const BaseSelect = Select;
export type BaseSelectProps = SelectProps;

export const BaseDropzone = Dropzone;
export const BaseDropzoneAccept = Dropzone.Accept;
export const BaseDropzoneIdle = Dropzone.Idle;
export const BaseDropzoneReject = Dropzone.Reject;
export const BASE_IMAGE_MIME_TYPE = IMAGE_MIME_TYPE;
export type BaseDropzoneProps = DropzoneProps;
export type BaseFileWithPath = FileWithPath;
export type BaseFileRejection = FileRejection;
